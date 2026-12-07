import { resolve } from 'node:path';

import { COMMON_TYPES } from '../constants.ts';
import { catalogDefs } from './document.ts';
import type {
  CatalogBundle,
  CatalogComponent,
  CatalogProp,
  JsonSchema,
  PropMapping,
  SlotEvidence,
} from './model.ts';
import {
  type SlotUsage,
  type StoryFacts,
  type TypeResolver,
  createTypeResolver,
  readStoryFacts,
} from './type-resolver.ts';

interface SbType {
  name: string;
  required?: boolean;
  value?: unknown;
}

interface DocgenArgType {
  name: string;
  description?: string;
  type?: SbType;
  table?: { type?: { summary?: string }; defaultValue?: { summary?: string } };
}

export interface DocgenComponent {
  id: string;
  name: string;
  path: string;
  description?: string;
  argTypes?: Record<string, DocgenArgType>;
  reactComponentMeta?: { filePath?: string; exportName?: string };
}

const REACT_NODE = /^(React\.)?(ReactNode|ReactElement|JSX\.Element)\b/;
const EVENT_HANDLER = /^on[A-Z]/;

const DYNAMIC_REFS: Record<string, string> = {
  string: 'DynamicString',
  number: 'DynamicNumber',
  boolean: 'DynamicBoolean',
};

const ref = (name: string): JsonSchema => ({ $ref: `${COMMON_TYPES}${name}` });

function enumSchema(values: unknown[]): JsonSchema | undefined {
  if (values.every((value) => typeof value === 'string')) {
    return { type: 'string', enum: values };
  }
  if (values.every((value) => typeof value === 'number')) {
    return { type: 'number', enum: values };
  }
  return undefined;
}

/** Converts the types docgen fully describes. Anything else is left to the TypeScript resolver. */
function schemaFromDocgen(type: SbType): JsonSchema | undefined {
  if (DYNAMIC_REFS[type.name]) {
    return ref(DYNAMIC_REFS[type.name]);
  }
  if (type.name === 'enum' && Array.isArray(type.value)) {
    return enumSchema(type.value);
  }
  return undefined;
}

function slotMapping(propName: string, usage: Set<SlotUsage> | undefined): PropMapping {
  if (usage?.has('components')) {
    return { kind: 'child-slot', evidence: 'stories-components' };
  }
  if (usage?.has('text')) {
    return { kind: 'text-slot', evidence: 'stories-text' };
  }
  const evidence: SlotEvidence = 'no-story-evidence';
  return propName === 'children' ? { kind: 'child-slot', evidence } : { kind: 'text-slot', evidence };
}

function parseDefault(summary: string | undefined): CatalogProp['defaultValue'] {
  if (summary === undefined) {
    return undefined;
  }
  const quoted = summary.match(/^(['"])(.*)\1$/);
  if (quoted) {
    return quoted[2];
  }
  if (summary === 'true' || summary === 'false') {
    return summary === 'true';
  }
  return summary.trim() !== '' && !Number.isNaN(Number(summary)) ? Number(summary) : undefined;
}

interface MappingContext {
  component: DocgenComponent;
  stories: StoryFacts;
  resolver: TypeResolver;
}

function mapProp(argType: DocgenArgType, context: MappingContext): PropMapping {
  const type = argType.type ?? { name: 'other' };
  const summary = typeof type.value === 'string' ? type.value : (argType.table?.type?.summary ?? '');

  if (!type.required && !argType.description && !context.stories.suppliedProps.has(argType.name)) {
    return {
      kind: 'dropped',
      reason: 'Optional, undocumented and unused by the stories, so an agent has nothing to decide by.',
    };
  }
  if (type.name === 'function') {
    return EVENT_HANDLER.test(argType.name)
      ? { kind: 'action' }
      : { kind: 'dropped', reason: 'A function prop that is not an event handler has no A2UI form.' };
  }
  if (REACT_NODE.test(summary)) {
    return slotMapping(argType.name, context.stories.slotUsage.get(argType.name));
  }

  const fromDocgen = schemaFromDocgen(type);
  if (fromDocgen) {
    return { kind: 'value', schema: fromDocgen, source: 'docgen' };
  }

  const { filePath, exportName } = context.component.reactComponentMeta ?? {};
  const fromTypeScript =
    filePath && exportName ? context.resolver.propSchema({ filePath, exportName }, argType.name) : undefined;
  return fromTypeScript
    ? { kind: 'value', schema: fromTypeScript, source: 'typescript' }
    : { kind: 'dropped', reason: `The type \`${summary || type.name}\` has no JSON Schema form.` };
}

function toCatalogComponent(component: DocgenComponent, context: MappingContext): CatalogComponent {
  const props = Object.values(component.argTypes ?? {}).map((argType): CatalogProp => ({
    name: argType.name,
    description: argType.description || undefined,
    required: argType.type?.required === true,
    defaultValue: parseDefault(argType.table?.defaultValue?.summary),
    typeSummary: argType.table?.type?.summary ?? argType.type?.name ?? 'unknown',
    mapping: mapProp(argType, context),
  }));
  // Types can mark a prop required that no story passes, as polymorphic `component` props do.
  // The stories render without it, so only a required prop the stories do supply blocks the component.
  const { suppliedProps, storyArgs } = context.stories;
  const blocking = props.find(
    (prop) =>
      prop.required &&
      prop.mapping.kind === 'dropped' &&
      (storyArgs.length === 0 || suppliedProps.has(prop.name))
  );
  const literalProps = new Set(
    props
      .filter((prop) => prop.mapping.kind === 'value' || prop.mapping.kind === 'text-slot')
      .map((prop) => prop.name)
  );
  return {
    name: component.name,
    storybookId: component.id,
    storyImportPath: component.path,
    description: component.description || undefined,
    props,
    examples: context.stories.storyArgs.map(({ story, args }) => ({
      story,
      props: Object.fromEntries(Object.entries(args).filter(([name]) => literalProps.has(name))),
    })),
    excluded: blocking ? `The required prop \`${blocking.name}\` cannot be expressed in A2UI.` : undefined,
  };
}

const SLOT_REFS = { 'text-slot': 'DynamicString', 'child-slot': 'ChildList', action: 'Action' } as const;

function propSchema(prop: CatalogProp): JsonSchema | undefined {
  const { mapping } = prop;
  if (mapping.kind === 'dropped') {
    return undefined;
  }
  const base = mapping.kind === 'value' ? mapping.schema : ref(SLOT_REFS[mapping.kind]);
  return {
    ...base,
    ...(prop.description ? { description: prop.description } : {}),
    ...(prop.defaultValue !== undefined ? { default: prop.defaultValue } : {}),
  };
}

function componentSchema(component: CatalogComponent): JsonSchema {
  const properties: Record<string, JsonSchema> = { component: { const: component.name } };
  const required = ['component'];
  for (const prop of component.props) {
    const schema = propSchema(prop);
    if (schema) {
      properties[prop.name] = schema;
      if (prop.required) {
        required.push(prop.name);
      }
    }
  }
  return {
    type: 'object',
    ...(component.description ? { description: component.description } : {}),
    properties,
    required,
  };
}

const hasSlot = (component: CatalogComponent, kind: 'text-slot' | 'child-slot') =>
  component.props.some((prop) => prop.mapping.kind === kind);

function instructions(components: CatalogComponent[]): string {
  const containers = components.filter((component) => hasSlot(component, 'child-slot'));
  const names = (list: CatalogComponent[]) => list.map((component) => component.name).join(', ');
  return [
    containers.length
      ? `Layout: nest components through the containers ${names(containers)}. Their \`children\` prop lists component ids. The component with id \`root\` must be one of them.`
      : 'This catalog has no container component, so a surface can show a single component with id `root`.',
    'Text props take the text itself. Never put a component id into a text prop.',
    'Use only the props a component declares. Omit optional props you have no value for.',
  ].join('\n');
}

export interface GenerateOptions {
  catalogId: string;
  title: string;
  cwd: string;
}

export function generateCatalog(docgen: DocgenComponent[], options: GenerateOptions): CatalogBundle {
  const sources = docgen.flatMap(({ reactComponentMeta }) =>
    reactComponentMeta?.filePath && reactComponentMeta.exportName
      ? [{ filePath: reactComponentMeta.filePath, exportName: reactComponentMeta.exportName }]
      : []
  );
  const resolver = createTypeResolver(sources, options.cwd);

  const components = docgen
    .map((component) =>
      toCatalogComponent(component, {
        component,
        resolver,
        stories: readStoryFacts(resolve(options.cwd, component.path)),
      })
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  const offered = components.filter((component) => !component.excluded);
  const catalog: JsonSchema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: options.catalogId,
    catalogId: options.catalogId,
    protocolVersion: '1.0',
    title: options.title,
    description: `Generated by Storybook from ${offered.length} documented components.`,
    instructions: instructions(offered),
    components: Object.fromEntries(offered.map((component) => [component.name, componentSchema(component)])),
    $defs: catalogDefs(offered.map((component) => component.name)),
  };

  return { catalogId: options.catalogId, catalog, components };
}
