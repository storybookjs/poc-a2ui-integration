import type { CatalogBundle, JsonSchema } from './model.ts';

/** The unions a catalog document declares over the components and functions it offers. */
export const catalogDefs = (componentNames: string[]): JsonSchema => ({
  anyComponent: {
    oneOf: componentNames.map((name) => ({ $ref: `#/components/${name}` })),
    discriminator: { propertyName: 'component' },
  },
  anyFunction: { not: {} },
});

/**
 * Cuts the catalog into one catalog per component, for a consumer that registers components one by
 * one. A surface combines them by naming the catalog on each component.
 *
 * Each is a complete document, because the official loader rejects a `$ref` into another catalog.
 */
export function componentCatalogs({ catalog, catalogId }: CatalogBundle): Record<string, JsonSchema> {
  const { title, components } = catalog as { title: string; components: Record<string, JsonSchema> };
  return Object.fromEntries(
    Object.entries(components).map(([name, schema]) => {
      const id = new URL(`catalog/${name}.json`, catalogId).href;
      return [
        name,
        {
          $schema: catalog.$schema,
          $id: id,
          catalogId: id,
          protocolVersion: catalog.protocolVersion,
          title: `${title}: ${name}`,
          description: `The ${name} component alone, cut from ${catalogId}.`,
          components: { [name]: schema },
          $defs: catalogDefs([name]),
        },
      ];
    })
  );
}
