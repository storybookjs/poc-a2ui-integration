export type JsonSchema = Record<string, unknown>;

export type SlotEvidence = 'stories-text' | 'stories-components' | 'no-story-evidence';

/**
 * How one component prop is expressed in the A2UI catalog.
 *
 * A2UI has no equivalent of `ReactNode`: a prop is either a value, a reference to other components
 * or an event. The slot kinds record which of those a `ReactNode` prop became, and why.
 */
export type PropMapping =
  | { kind: 'value'; schema: JsonSchema; source: 'docgen' | 'typescript' }
  | { kind: 'text-slot'; evidence: SlotEvidence }
  | { kind: 'child-slot'; evidence: SlotEvidence }
  | { kind: 'action' }
  | { kind: 'dropped'; reason: string };

export interface CatalogProp {
  name: string;
  description?: string;
  required: boolean;
  defaultValue?: string | number | boolean;
  typeSummary: string;
  mapping: PropMapping;
}

/** The literal args of one story, limited to the props that made it into the catalog. */
export interface StoryExample {
  story: string;
  props: Record<string, unknown>;
}

export interface CatalogComponent {
  name: string;
  storybookId: string;
  storyImportPath: string;
  description?: string;
  props: CatalogProp[];
  examples: StoryExample[];
  /** Set when the component cannot be offered to an agent, with the reason. */
  excluded?: string;
}

export interface CatalogBundle {
  catalogId: string;
  /** The portable A2UI v1.0 catalog document. */
  catalog: JsonSchema;
  /** Every component Storybook knows, including the excluded ones, with the mapping of each prop. */
  components: CatalogComponent[];
}

export interface A2uiComponent {
  id: string;
  component: string;
  [prop: string]: unknown;
}

export interface SurfaceState {
  components: A2uiComponent[];
  dataModel: Record<string, unknown>;
}
