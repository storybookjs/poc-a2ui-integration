import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Catalog } from '@a2ui/web_core/v1_0';

import { componentCatalogs } from '../addon/catalog/document.ts';
import type { CatalogBundle, CatalogComponent, JsonSchema } from '../addon/catalog/model.ts';
import { validateMessages } from '../addon/server/validate.ts';
import { childSlot, defaultContainer, initialProps } from '../addon/surface/state.ts';

const [source, outDir] = process.argv.slice(2);
if (!source || !outDir) {
  console.error('Usage: node scripts/write-catalogs.ts <bundle url or file> <output directory>');
  process.exit(1);
}

const bundle: CatalogBundle = /^https?:/.test(source)
  ? await (await fetch(source)).json()
  : JSON.parse(readFileSync(source, 'utf8'));
const offered = bundle.components.filter((component) => !component.excluded);
const perComponent = componentCatalogs(bundle);

const surface = (components: unknown[], catalogId?: string) => [
  { version: '1.0', createSurface: { surfaceId: 'check', ...(catalogId ? { catalogId } : {}), components } },
];

/** One container that holds one of every component, each built from its first story. */
function showcase(catalogOf: (spec: CatalogComponent) => string | undefined): unknown[] | undefined {
  const container = defaultContainer(bundle);
  const slot = childSlot(container);
  if (!container || !slot) {
    return undefined;
  }
  const named = (spec: CatalogComponent) => {
    const catalogId = catalogOf(spec);
    return catalogId ? { catalogId } : {};
  };
  const parts = offered.map((spec) => ({
    id: `${spec.name.toLowerCase()}_1`,
    component: spec.name,
    ...named(spec),
    ...initialProps(spec),
  }));
  const root = {
    id: 'root',
    component: container.name,
    ...named(container),
    ...initialProps(container, { fromStory: false }),
    [slot]: parts.map((part) => part.id),
  };
  return [root, ...parts];
}

interface Row {
  file: string;
  bytes: number;
  components: number;
  loads: string;
  example: string;
}

const verdict = (error: string | undefined) => error ?? 'accepted';

function write(file: string, document: JsonSchema, example: string): Row {
  const text = `${JSON.stringify(document, null, 2)}\n`;
  writeFileSync(join(outDir, file), text);
  let loads = 'yes';
  let components = 0;
  try {
    components = Catalog.fromJson(structuredClone(document)).components.size;
  } catch (error) {
    loads = (error as Error).message;
  }
  return { file, bytes: Buffer.byteLength(text), components, loads, example };
}

mkdirSync(outDir, { recursive: true });

const together = showcase(() => undefined);
const rows = [
  write(
    'catalog.json',
    bundle.catalog,
    together ? verdict(validateMessages(bundle.catalog, surface(together, bundle.catalogId))) : 'no container'
  ),
  ...offered.map((spec) => {
    const document = perComponent[spec.name];
    const alone = surface([{ id: 'root', component: spec.name, ...initialProps(spec) }], String(document.catalogId));
    return write(`${spec.name}.catalog.json`, document, verdict(validateMessages(document, alone)));
  }),
];
console.table(rows);

const mixed = showcase((spec) => String(perComponent[spec.name].catalogId));
const mixedVerdict = mixed
  ? verdict(validateMessages(Object.values(perComponent), surface(mixed)))
  : 'no container';
console.log(`One surface that names a per-component catalog on every component: ${mixedVerdict}`);

if (rows.some((row) => row.loads !== 'yes' || row.example !== 'accepted') || mixedVerdict !== 'accepted') {
  process.exitCode = 1;
}
