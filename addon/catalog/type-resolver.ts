import ts from 'typescript';

import type { JsonSchema } from './model.ts';

const MAX_DEPTH = 6;
/**
 * A prop whose type expands past this many schema nodes is a styling surface such as `sx` or
 * `CSSProperties`, not a data shape. Expanding one costs minutes and yields nothing an agent should set.
 */
const MAX_NODES = 250;
/**
 * A literal union past this size is a platform vocabulary, such as every HTML tag name an
 * `ElementType` accepts, and not a choice between a component's own options.
 */
const MAX_ENUM_VALUES = 40;

export interface ComponentSource {
  filePath: string;
  exportName: string;
}

export type SlotUsage = 'text' | 'components';

export interface TypeResolver {
  /** Resolves the declared type of one prop to JSON Schema, or `undefined` when it has no JSON form. */
  propSchema: (source: ComponentSource, propName: string) => JsonSchema | undefined;
}

function loadCompilerOptions(cwd: string): ts.CompilerOptions {
  const configPath = ts.findConfigFile(cwd, ts.sys.fileExists);
  if (!configPath) {
    return { jsx: ts.JsxEmit.ReactJSX, strict: true, skipLibCheck: true };
  }
  const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
  return ts.parseJsonConfigFileContent(config, ts.sys, cwd).options;
}

/** Docgen reports a published component by its JavaScript module. Its types live in the declaration beside it. */
function typedFile(filePath: string): string {
  const declaration = filePath.replace(/\.([mc]?)js$/, '.d.$1ts');
  return declaration !== filePath && ts.sys.fileExists(declaration) ? declaration : filePath;
}

export function createTypeResolver(sources: ComponentSource[], cwd: string): TypeResolver {
  const program = ts.createProgram(
    [...new Set(sources.map((source) => typedFile(source.filePath)))],
    { ...loadCompilerOptions(cwd), noEmit: true }
  );
  const checker = program.getTypeChecker();

  const describe = (symbol: ts.Symbol) =>
    ts.displayPartsToString(symbol.getDocumentationComment(checker)) || undefined;

  const literalValue = (type: ts.Type) =>
    type.isStringLiteral() || type.isNumberLiteral() ? type.value : undefined;

  /**
   * A union keeps the members that have a JSON form and loses the rest, such as the callback form of
   * a responsive value. The catalog may accept less than the component does, never more.
   */
  const unionSchema = (type: ts.UnionType, depth: number): JsonSchema | undefined => {
    const members = type.types.filter(
      (member) => !(member.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))
    );
    const literals = members.map(literalValue).filter((value) => value !== undefined);
    if (literals.length > MAX_ENUM_VALUES) {
      return undefined;
    }
    const hasBoolean = members.some((member) => member.flags & ts.TypeFlags.BooleanLiteral);
    const others = members.filter(
      (member) => literalValue(member) === undefined && !(member.flags & ts.TypeFlags.BooleanLiteral)
    );

    const schemas: JsonSchema[] = [];
    for (const literalType of ['string', 'number'] as const) {
      const values = literals.filter((value) => typeof value === literalType);
      if (values.length) {
        schemas.push({ type: literalType, enum: values });
      }
    }
    if (hasBoolean) {
      schemas.push({ type: 'boolean' });
    }
    for (const member of others) {
      const schema = toSchema(member, depth + 1);
      if (schema && !schemas.some((known) => JSON.stringify(known) === JSON.stringify(schema))) {
        schemas.push(schema);
      }
    }
    if (schemas.length === 0) {
      return undefined;
    }
    return schemas.length === 1 ? schemas[0] : { anyOf: schemas };
  };

  const objectSchema = (type: ts.Type, depth: number): JsonSchema | undefined => {
    if (type.getCallSignatures().length > 0) {
      return undefined;
    }
    const properties: Record<string, JsonSchema> = {};
    const required: string[] = [];
    for (const property of type.getProperties()) {
      const optional = Boolean(property.flags & ts.SymbolFlags.Optional);
      const schema = toSchema(checker.getTypeOfSymbol(property), depth + 1);
      if (!schema && optional) {
        continue;
      }
      if (!schema) {
        return undefined;
      }
      const description = describe(property);
      properties[property.name] = description ? { ...schema, description } : schema;
      if (!optional) {
        required.push(property.name);
      }
    }
    const index = checker.getIndexInfoOfType(type, ts.IndexKind.String);
    const indexSchema = index ? toSchema(index.type, depth + 1) : undefined;
    if ((index && !indexSchema) || (!index && Object.keys(properties).length === 0)) {
      return undefined;
    }
    return {
      type: 'object',
      ...(Object.keys(properties).length ? { properties } : {}),
      ...(required.length ? { required } : {}),
      additionalProperties: indexSchema ?? false,
    };
  };

  let nodes = 0;

  function toSchema(type: ts.Type, depth = 0): JsonSchema | undefined {
    nodes += 1;
    if (depth > MAX_DEPTH || nodes > MAX_NODES) {
      return undefined;
    }
    if (type.isUnion()) {
      return unionSchema(type, depth);
    }
    if (type.flags & ts.TypeFlags.StringLike) {
      return type.isStringLiteral() ? { const: type.value } : { type: 'string' };
    }
    if (type.flags & ts.TypeFlags.NumberLike) {
      return type.isNumberLiteral() ? { const: type.value } : { type: 'number' };
    }
    if (type.flags & ts.TypeFlags.BooleanLike) {
      return { type: 'boolean' };
    }
    if (checker.isArrayType(type)) {
      const items = toSchema(checker.getTypeArguments(type as ts.TypeReference)[0], depth + 1);
      return items ? { type: 'array', items } : undefined;
    }
    if (type.flags & ts.TypeFlags.Object) {
      return objectSchema(type, depth);
    }
    return undefined;
  }

  const propsTypeOf = ({ filePath, exportName }: ComponentSource): ts.Type | undefined => {
    const sourceFile = program.getSourceFile(typedFile(filePath));
    const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
    const exported = moduleSymbol
      ? checker.getExportsOfModule(moduleSymbol).find((symbol) => symbol.name === exportName)
      : undefined;
    if (!sourceFile || !exported) {
      return undefined;
    }
    const [signature] = checker.getTypeOfSymbolAtLocation(exported, sourceFile).getCallSignatures();
    const [propsParameter] = signature?.getParameters() ?? [];
    return propsParameter ? checker.getTypeOfSymbolAtLocation(propsParameter, sourceFile) : undefined;
  };

  return {
    propSchema: (source, propName) => {
      const property = propsTypeOf(source)?.getProperty(propName);
      if (!property) {
        return undefined;
      }
      nodes = 0;
      const schema = toSchema(checker.getTypeOfSymbol(property));
      // Past the budget the schema is a truncated fragment of the type, which would mislead an agent.
      return nodes > MAX_NODES ? undefined : schema;
    },
  };
}

const TEXT_KINDS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateExpression,
  ts.SyntaxKind.NumericLiteral,
]);

const COMPONENT_KINDS = new Set([
  ts.SyntaxKind.JsxElement,
  ts.SyntaxKind.JsxSelfClosingElement,
  ts.SyntaxKind.JsxFragment,
  ts.SyntaxKind.ArrayLiteralExpression,
]);

const unwrap = (node: ts.Expression): ts.Expression =>
  ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node;

const NOT_LITERAL = Symbol('not-literal');

function literal(expression: ts.Expression): unknown {
  const node = unwrap(expression);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isNumericLiteral(node)) {
    return Number(node.text);
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) {
    const operand = literal(node.operand);
    return typeof operand === 'number' ? -operand : NOT_LITERAL;
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
    return node.kind === ts.SyntaxKind.TrueKeyword;
  }
  if (ts.isArrayLiteralExpression(node)) {
    const items = node.elements.map(literal);
    return items.includes(NOT_LITERAL) ? NOT_LITERAL : items;
  }
  if (ts.isObjectLiteralExpression(node)) {
    const entries = Object.entries(literalProperties(node));
    return entries.length === node.properties.length ? Object.fromEntries(entries) : NOT_LITERAL;
  }
  return NOT_LITERAL;
}

function literalProperties(object: ts.ObjectLiteralExpression): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const property of object.properties) {
    const name =
      ts.isPropertyAssignment(property) && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))
        ? property.name.text
        : undefined;
    const value = name && ts.isPropertyAssignment(property) ? literal(property.initializer) : NOT_LITERAL;
    if (name && value !== NOT_LITERAL) {
      result[name] = value;
    }
  }
  return result;
}

export interface StoryFacts {
  /** What the stories pass to each prop through `args`: text or components. */
  slotUsage: Map<string, Set<SlotUsage>>;
  /** The literal args of each story, with the meta args as their base. */
  storyArgs: { story: string; args: Record<string, unknown> }[];
  /** Every prop some story or the meta passes through `args`, whatever the value. */
  suppliedProps: Set<string>;
}

const propertyNamed = (object: ts.ObjectLiteralExpression, name: string) =>
  object.properties.find(
    (property): property is ts.PropertyAssignment =>
      ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text === name
  );

/** Reads from a story file the facts docgen cannot know: how each prop is used in practice. */
export function readStoryFacts(storyFilePath: string): StoryFacts {
  const slotUsage: StoryFacts['slotUsage'] = new Map();
  const stories: StoryFacts['storyArgs'] = [];
  const suppliedProps = new Set<string>();
  let metaArgs: Record<string, unknown> = {};

  const text = ts.sys.readFile(storyFilePath);
  if (!text) {
    return { slotUsage, storyArgs: stories, suppliedProps };
  }
  const sourceFile = ts.createSourceFile(storyFilePath, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

  const recordSlots = (args: ts.ObjectLiteralExpression) => {
    for (const property of args.properties) {
      if (!ts.isPropertyAssignment(property) || !ts.isIdentifier(property.name)) {
        continue;
      }
      suppliedProps.add(property.name.text);
      const kind = unwrap(property.initializer).kind;
      const usage: SlotUsage | undefined = TEXT_KINDS.has(kind)
        ? 'text'
        : COMPONENT_KINDS.has(kind)
          ? 'components'
          : undefined;
      if (usage) {
        slotUsage.set(property.name.text, (slotUsage.get(property.name.text) ?? new Set()).add(usage));
      }
    }
  };

  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const initializer = unwrap(
        ts.isSatisfiesExpression(node.initializer) || ts.isAsExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer
      );
      const args = ts.isObjectLiteralExpression(initializer) ? propertyNamed(initializer, 'args') : undefined;
      if (ts.isObjectLiteralExpression(initializer) && args && ts.isObjectLiteralExpression(args.initializer)) {
        recordSlots(args.initializer);
        const literals = literalProperties(args.initializer);
        if (propertyNamed(initializer, 'component')) {
          metaArgs = literals;
        } else {
          stories.push({ story: node.name.text, args: literals });
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);

  return {
    slotUsage,
    storyArgs: stories.map(({ story, args }) => ({ story, args: { ...metaArgs, ...args } })),
    suppliedProps,
  };
}
