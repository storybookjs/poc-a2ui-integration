import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Catalog } from '@a2ui/web_core/v1_0';

import { type DocgenComponent, generateCatalog } from '../addon/catalog/generate.ts';
import { validateMessages } from '../addon/server/validate.ts';

const sample: Record<string, DocgenComponent> = JSON.parse(
  readFileSync(new URL('./docgen-sample.json', import.meta.url), 'utf8')
);
// The sample keeps component paths relative to the project root. The docgen service reports them absolute.
const docgen = Object.values(sample).map((component) => ({
  ...component,
  reactComponentMeta: component.reactComponentMeta?.filePath
    ? { ...component.reactComponentMeta, filePath: resolve(component.reactComponentMeta.filePath) }
    : component.reactComponentMeta,
}));

const started = performance.now();
const bundle = generateCatalog(docgen, {
  catalogId: 'http://localhost:6016/a2ui/catalog.json',
  title: 'a2ui-spike components',
  cwd: process.cwd(),
});
const elapsed = Math.round(performance.now() - started);

writeFileSync(new URL('./catalog.generated.json', import.meta.url), JSON.stringify(bundle.catalog, null, 2));

const loaded = Catalog.fromJson(structuredClone(bundle.catalog));
console.log(`generated in ${elapsed} ms, official loader accepted ${loaded.components.size} components`);

const counts: Record<string, number> = {};
for (const component of bundle.components) {
  for (const prop of component.props) {
    const key =
      prop.mapping.kind === 'value' ? `value (${prop.mapping.source})` : prop.mapping.kind;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  if (component.excluded) {
    console.log(`excluded ${component.name}: ${component.excluded}`);
  }
}
console.log(counts);

const id = bundle.catalogId;
const surface = (components: unknown[]) => [
  { version: '1.0', createSurface: { surfaceId: 's', catalogId: id, components } },
];
const cases: Record<string, unknown[]> = {
  valid: surface([
    { id: 'root', component: 'Stack', children: ['title', 'chart'] },
    { id: 'title', component: 'Heading', level: 1, children: 'Sales' },
    { id: 'chart', component: 'BarChart', data: [{ label: 'Mon', value: 3 }] },
  ]),
  'unknown component': surface([{ id: 'root', component: 'Carousel' }]),
  'bad enum': surface([{ id: 'root', component: 'Badge', children: 'x', tone: 'purple' }]),
  'bad nested shape': surface([{ id: 'root', component: 'BarChart', data: [{ label: 'Mon', value: 'three' }] }]),
  'missing required': surface([{ id: 'root', component: 'Stat', label: 'Revenue' }]),
  'dangling child': surface([{ id: 'root', component: 'Stack', children: ['ghost'] }]),
};
for (const [name, messages] of Object.entries(cases)) {
  console.log(`${name}: ${validateMessages(bundle.catalog, messages)?.slice(0, 200) ?? 'OK'}`);
}
