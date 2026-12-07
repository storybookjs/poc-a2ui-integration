import type { A2uiComponent, CatalogBundle, CatalogComponent, CatalogProp, SurfaceState } from '../catalog/model.ts';
import { COMMON_TYPES, ROOT_ID, SURFACE_ID } from '../constants.ts';

export const emptySurface: SurfaceState = { components: [], dataModel: {} };

type SpecLookup = (name: string) => CatalogComponent | undefined;

export const specLookup = (bundle: CatalogBundle): SpecLookup => {
  const specs = new Map(bundle.components.map((component) => [component.name, component]));
  return (name) => specs.get(name);
};

export const childSlot = (spec: CatalogComponent | undefined) =>
  spec?.props.find((prop) => prop.mapping.kind === 'child-slot')?.name;

/** The surface as the single `createSurface` message a renderer or a story would receive. */
export function toMessages(surface: SurfaceState, catalogId: string): unknown[] {
  if (surface.components.length === 0) {
    return [];
  }
  return [
    {
      version: '1.0',
      createSurface: {
        surfaceId: SURFACE_ID,
        catalogId,
        components: surface.components,
        ...(Object.keys(surface.dataModel).length ? { dataModel: surface.dataModel } : {}),
      },
    },
  ];
}

interface AgentMessage {
  createSurface?: { components?: A2uiComponent[]; dataModel?: Record<string, unknown> };
  updateComponents?: { components?: A2uiComponent[] };
  updateDataModel?: { path?: string; value?: unknown };
}

/** Folds a stream of agent messages into the surface they describe. */
export function fromMessages(messages: unknown[]): SurfaceState {
  return (messages as AgentMessage[]).reduce<SurfaceState>((surface, message) => {
    if (message.createSurface) {
      return {
        components: message.createSurface.components ?? [],
        dataModel: message.createSurface.dataModel ?? {},
      };
    }
    if (message.updateComponents) {
      const updated = new Map(surface.components.map((component) => [component.id, component]));
      for (const component of message.updateComponents.components ?? []) {
        updated.set(component.id, component);
      }
      return { ...surface, components: [...updated.values()] };
    }
    const { path = '/', value } = message.updateDataModel ?? {};
    if (message.updateDataModel && path === '/' && value && typeof value === 'object') {
      return { ...surface, dataModel: value as Record<string, unknown> };
    }
    return surface;
  }, emptySurface);
}

const childIds = (component: A2uiComponent, lookup: SpecLookup): string[] => {
  const slot = childSlot(lookup(component.component));
  const value = slot ? component[slot] : undefined;
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
};

export interface Layer {
  component: A2uiComponent;
  depth: number;
  parentId?: string;
  /** Position among the siblings, and how many there are, so the editor knows what can move. */
  index: number;
  siblings: number;
}

/** The components in display order, depth first from the root. */
export function layers(surface: SurfaceState, lookup: SpecLookup): Layer[] {
  const byId = new Map(surface.components.map((component) => [component.id, component]));
  const result: Layer[] = [];
  const visit = (id: string, depth: number, parentId: string | undefined, index: number, siblings: number) => {
    const component = byId.get(id);
    if (!component || result.some((layer) => layer.component.id === id)) {
      return;
    }
    result.push({ component, depth, parentId, index, siblings });
    const children = childIds(component, lookup);
    children.forEach((childId, childIndex) => visit(childId, depth + 1, id, childIndex, children.length));
  };
  visit(ROOT_ID, 0, undefined, 0, 1);
  return result;
}

const isRef = (prop: CatalogProp, name: string) =>
  prop.mapping.kind === 'value' && prop.mapping.schema.$ref === `${COMMON_TYPES}${name}`;

function placeholder(prop: CatalogProp, spec: CatalogComponent): unknown {
  const { mapping } = prop;
  if (mapping.kind === 'child-slot') {
    return [];
  }
  if (mapping.kind === 'text-slot' || isRef(prop, 'DynamicString')) {
    return prop.name === 'children' ? spec.name : prop.name;
  }
  if (mapping.kind !== 'value') {
    return undefined;
  }
  if (isRef(prop, 'DynamicNumber')) {
    return 0;
  }
  if (isRef(prop, 'DynamicBoolean')) {
    return false;
  }
  const { schema } = mapping;
  if (Array.isArray(schema.enum)) {
    return schema.enum[0];
  }
  return schema.type === 'array' ? [] : {};
}

/**
 * Initial props for a new instance: the first story's args, then a placeholder for what is still
 * required. The container a surface is wrapped in takes no story args, because a story's layout
 * choices say nothing about the surface being composed.
 */
export function initialProps(spec: CatalogComponent, { fromStory = true } = {}): Record<string, unknown> {
  const example = fromStory ? (spec.examples[0]?.props ?? {}) : {};
  const props: Record<string, unknown> = {};
  for (const prop of spec.props) {
    if (prop.mapping.kind === 'dropped' || prop.mapping.kind === 'action') {
      continue;
    }
    if (prop.mapping.kind === 'child-slot') {
      props[prop.name] = [];
    } else if (prop.name in example) {
      props[prop.name] = example[prop.name];
    } else if (prop.required) {
      props[prop.name] = placeholder(prop, spec);
    }
  }
  return props;
}

/** A2UI v1.0 requires component ids to be identifiers, so the separator cannot be a hyphen. */
function uniqueId(surface: SurfaceState, name: string): string {
  const taken = new Set(surface.components.map((component) => component.id));
  const base = name.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  let index = 1;
  while (taken.has(`${base}_${index}`)) {
    index += 1;
  }
  return `${base}_${index}`;
}

const appendChild = (parent: A2uiComponent, slot: string, id: string): A2uiComponent => ({
  ...parent,
  [slot]: [...(Array.isArray(parent[slot]) ? (parent[slot] as string[]) : []), id],
});

/** Picks the component a surface is stacked in when the first thing added is not a container itself. */
export function defaultContainer(bundle: CatalogBundle): CatalogComponent | undefined {
  const containers = bundle.components.filter((component) => !component.excluded && childSlot(component));
  return containers.find((component) => /stack|column|flex|box|layout/i.test(component.name)) ?? containers[0];
}

/**
 * Adds a new instance of `spec` to the surface: into `parentId` when that component has a child
 * slot, and into the root otherwise. The first component added becomes the root, wrapped in the
 * default container when it cannot hold children itself.
 */
export function addComponent(
  surface: SurfaceState,
  spec: CatalogComponent,
  bundle: CatalogBundle,
  parentId?: string
): { surface: SurfaceState; id: string } {
  const lookup = specLookup(bundle);
  const hasRoot = surface.components.some((component) => component.id === ROOT_ID);

  if (!hasRoot) {
    const container = childSlot(spec) ? undefined : defaultContainer(bundle);
    if (!container) {
      const root = { id: ROOT_ID, component: spec.name, ...initialProps(spec) };
      return { surface: { ...surface, components: [root] }, id: ROOT_ID };
    }
    const root = { id: ROOT_ID, component: container.name, ...initialProps(container, { fromStory: false }) };
    return addComponent({ ...surface, components: [root] }, spec, bundle, ROOT_ID);
  }

  const id = uniqueId(surface, spec.name);
  const parent = surface.components.find((component) => component.id === parentId);
  const target = parent && childSlot(lookup(parent.component)) ? parent.id : ROOT_ID;
  const components = surface.components.map((component) => {
    const slot = component.id === target ? childSlot(lookup(component.component)) : undefined;
    return slot ? appendChild(component, slot, id) : component;
  });
  return {
    surface: { ...surface, components: [...components, { id, component: spec.name, ...initialProps(spec) }] },
    id,
  };
}

/** Removes a component together with everything nested in it. */
export function removeComponent(surface: SurfaceState, id: string, bundle: CatalogBundle): SurfaceState {
  const lookup = specLookup(bundle);
  const byId = new Map(surface.components.map((component) => [component.id, component]));
  const doomed = new Set<string>();
  const collect = (current: string) => {
    const component = byId.get(current);
    if (!component || doomed.has(current)) {
      return;
    }
    doomed.add(current);
    childIds(component, lookup).forEach(collect);
  };
  collect(id);

  const components = surface.components
    .filter((component) => !doomed.has(component.id))
    .map((component) => {
      const slot = childSlot(lookup(component.component));
      return slot && Array.isArray(component[slot])
        ? { ...component, [slot]: (component[slot] as string[]).filter((childId) => !doomed.has(childId)) }
        : component;
    });
  return { ...surface, components };
}

/** Moves a component one position up (`-1`) or down (`1`) among its siblings. */
export function moveComponent(surface: SurfaceState, id: string, delta: -1 | 1, bundle: CatalogBundle): SurfaceState {
  const lookup = specLookup(bundle);
  const components = surface.components.map((component) => {
    const slot = childSlot(lookup(component.component));
    const children = slot && Array.isArray(component[slot]) ? (component[slot] as string[]) : undefined;
    const from = children?.indexOf(id) ?? -1;
    const to = from + delta;
    if (!slot || !children || from < 0 || to < 0 || to >= children.length) {
      return component;
    }
    const reordered = [...children];
    [reordered[from], reordered[to]] = [reordered[to], reordered[from]];
    return { ...component, [slot]: reordered };
  });
  return { ...surface, components };
}

/** Sets one prop of a component, or removes it when `value` is `undefined`. */
export function setProp(surface: SurfaceState, id: string, name: string, value: unknown): SurfaceState {
  const components = surface.components.map((component) => {
    if (component.id !== id) {
      return component;
    }
    const { [name]: _removed, ...rest } = component;
    return (value === undefined ? rest : { ...rest, [name]: value }) as A2uiComponent;
  });
  return { ...surface, components };
}
