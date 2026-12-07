import { type ComponentType, Fragment, type ReactNode } from 'react';

import { type ReactComponentImplementation, createComponentImplementation } from '@a2ui/react';
import { Catalog, type ComponentApi } from '@a2ui/web_core/v1_0';

import type { CatalogBundle, CatalogComponent } from '../catalog/model.ts';
import { ROUTES } from '../constants.ts';

export interface StoryLink {
  id: string;
  name: string;
}

export interface Runtime {
  bundle: CatalogBundle;
  catalog: Catalog<ReactComponentImplementation>;
  /** The stories of each offered component, by component name. */
  stories: Record<string, StoryLink[]>;
}

interface StoryModule {
  default?: { component?: ComponentType; input?: { component?: ComponentType } };
}

interface IndexEntry extends StoryLink {
  type: string;
  importPath: string;
}

interface StorybookPreview {
  storyStoreValue?: {
    importFn: (path: string) => Promise<StoryModule>;
    storyIndex?: { entries: Record<string, IndexEntry> };
  };
}

const storybookPreview = () =>
  (globalThis as { __STORYBOOK_PREVIEW__?: StorybookPreview }).__STORYBOOK_PREVIEW__?.storyStoreValue;

interface ChildRef {
  id: string;
  basePath?: string;
}

type AnyProps = Record<string, unknown>;

/** The binder hands over a static child list as plain ids and a templated one as resolved references. */
const toChildRef = (child: string | ChildRef): ChildRef => (typeof child === 'string' ? { id: child } : child);

async function importComponent(storyImportPath: string): Promise<ComponentType<AnyProps> | undefined> {
  const module = await storybookPreview()?.importFn(storyImportPath);
  const meta = module?.default;
  return (meta?.component ?? meta?.input?.component) as ComponentType<AnyProps> | undefined;
}

/** Binds one catalog entry to the component its stories document. */
function implement(
  api: ComponentApi,
  spec: CatalogComponent,
  Component: ComponentType<AnyProps>
): ReactComponentImplementation {
  return createComponentImplementation(api, ({ props, buildChild }) => {
    const resolved = props as AnyProps;
    const componentProps: AnyProps = {};
    for (const { name, mapping } of spec.props) {
      const value = resolved[name];
      if (value === undefined || mapping.kind === 'dropped') {
        continue;
      }
      if (mapping.kind === 'child-slot') {
        componentProps[name] = (value as (string | ChildRef)[]).map(toChildRef).map(
          (child): ReactNode => (
            <Fragment key={`${child.basePath ?? ''}:${child.id}`}>{buildChild(child.id, child.basePath)}</Fragment>
          )
        );
      } else if (mapping.kind === 'action') {
        componentProps[name] = () => (value as () => void)();
      } else {
        componentProps[name] = value;
      }
    }
    return <Component {...componentProps} />;
  });
}

/** Loads the generated catalog and attaches the real component to each of its entries. */
export async function loadRuntime(): Promise<Runtime> {
  const bundle: CatalogBundle = await (await fetch(ROUTES.bundle)).json();
  const schemas = Catalog.fromJson(structuredClone(bundle.catalog));
  const offered = bundle.components.filter((component) => !component.excluded);

  const implementations = await Promise.all(
    offered.map(async (spec) => {
      const api = schemas.components.get(spec.name);
      const Component = await importComponent(spec.storyImportPath);
      return api && Component ? implement(api, spec, Component) : undefined;
    })
  );

  const indexed = Object.values(storybookPreview()?.storyIndex?.entries ?? {}).filter(
    (entry) => entry.type === 'story'
  );

  return {
    bundle,
    catalog: new Catalog(
      bundle.catalogId,
      '1.0',
      implementations.filter((implementation) => implementation !== undefined)
    ),
    stories: Object.fromEntries(
      offered.map((spec) => [
        spec.name,
        indexed
          .filter((entry) => entry.importPath === spec.storyImportPath)
          .map(({ id, name }) => ({ id, name })),
      ])
    ),
  };
}
