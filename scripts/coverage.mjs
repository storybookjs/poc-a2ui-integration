import { readFileSync } from 'node:fs';

const bundle = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const label = (mapping) => (mapping.kind === 'value' ? `value/${mapping.source}` : mapping.kind);

const totals = {};
console.log('component'.padEnd(16), 'props', ' docgen', '  ts', ' text', ' child', ' action', ' dropped', ' offered');
for (const component of bundle.components) {
  const counts = {};
  for (const prop of component.props) {
    const key = label(prop.mapping);
    counts[key] = (counts[key] ?? 0) + 1;
    totals[key] = (totals[key] ?? 0) + 1;
  }
  const cell = (key, width) => String(counts[key] ?? 0).padStart(width);
  console.log(
    component.name.padEnd(16),
    String(component.props.length).padStart(5),
    cell('value/docgen', 7),
    cell('value/typescript', 4),
    cell('text-slot', 5),
    cell('child-slot', 6),
    cell('action', 7),
    cell('dropped', 8),
    component.excluded ? '  NO' : '  yes'
  );
}
const all = Object.values(totals).reduce((sum, count) => sum + count, 0);
console.log('\ntotals', JSON.stringify(totals), 'of', all);
console.log('catalog bytes', JSON.stringify(bundle.catalog).length);

const reasons = {};
for (const component of bundle.components) {
  for (const prop of component.props) {
    if (prop.mapping.kind === 'dropped') {
      const key = prop.typeSummary.length > 60 ? `${prop.typeSummary.slice(0, 60)}…` : prop.typeSummary;
      (reasons[key] ??= []).push(`${component.name}.${prop.name}`);
    }
  }
}
console.log('\ndropped by type:');
for (const [type, props] of Object.entries(reasons).sort((a, b) => b[1].length - a[1].length).slice(0, 14)) {
  console.log(`  ${String(props.length).padStart(3)}  ${type}   e.g. ${props.slice(0, 3).join(', ')}`);
}
