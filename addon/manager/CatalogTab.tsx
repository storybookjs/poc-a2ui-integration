import React from 'react';

import { styled } from 'storybook/theming/emotion';

import type { CatalogBundle, CatalogProp, PropMapping } from '../catalog/model.ts';
import { ROUTES } from '../constants.ts';
import { Mono, Muted, Row, Section, SectionTitle, Tag } from './styles.ts';

const EVIDENCE = {
  'stories-text': 'stories pass text',
  'stories-components': 'stories pass components',
  'no-story-evidence': 'no story uses it',
} as const;

function describeMapping(mapping: PropMapping): { label: string; tone: 'neutral' | 'positive' | 'warning' | 'negative'; detail?: string } {
  switch (mapping.kind) {
    case 'value':
      return mapping.source === 'docgen'
        ? { label: 'value', tone: 'positive', detail: 'from docgen' }
        : { label: 'value', tone: 'warning', detail: 'resolved with TypeScript' };
    case 'text-slot':
      return { label: 'text', tone: 'neutral', detail: EVIDENCE[mapping.evidence] };
    case 'child-slot':
      return { label: 'children', tone: 'neutral', detail: EVIDENCE[mapping.evidence] };
    case 'action':
      return { label: 'action', tone: 'neutral', detail: 'event sent to the agent' };
    case 'dropped':
      return { label: 'dropped', tone: 'negative', detail: mapping.reason };
  }
}

const countWhere = (props: CatalogProp[], test: (mapping: PropMapping) => boolean) =>
  props.filter((prop) => test(prop.mapping)).length;

const Stats = styled.dl(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
  gap: 8,
  margin: 0,
  '& > div': {
    padding: '8px 10px',
    border: `1px solid ${theme.appBorderColor}`,
    borderRadius: theme.appBorderRadius,
  },
  '& dt': { color: theme.textMutedColor, fontSize: theme.typography.size.s1, lineHeight: '16px' },
  '& dd': { margin: 0, fontSize: 18, lineHeight: '24px', fontWeight: theme.typography.weight.bold },
}));

const Component = styled.details(({ theme }) => ({
  border: `1px solid ${theme.appBorderColor}`,
  borderRadius: theme.appBorderRadius,
  '& > summary': {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    padding: '8px 10px',
    cursor: 'pointer',
    listStyle: 'none',
  },
  '& > summary::-webkit-details-marker': { display: 'none' },
  '&[open] > summary': { borderBottom: `1px solid ${theme.appBorderColor}` },
}));

const Props = styled.ul({
  listStyle: 'none',
  margin: 0,
  padding: '8px 10px',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
});

const PropLine = styled.li({
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
});

const Ellipsis = styled(Muted)({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

/** Shows what the generated catalog offers an agent, and how each prop of each component got there. */
export function CatalogTab({ bundle }: { bundle: CatalogBundle }) {
  const offered = bundle.components.filter((component) => !component.excluded);
  const props = bundle.components.flatMap((component) => component.props);
  const stats: [string, number][] = [
    ['Components offered', offered.length],
    ['Props from docgen', countWhere(props, (m) => m.kind === 'value' && m.source === 'docgen')],
    ['Props resolved with TypeScript', countWhere(props, (m) => m.kind === 'value' && m.source === 'typescript')],
    ['Slots decided by stories', countWhere(props, (m) => (m.kind === 'text-slot' || m.kind === 'child-slot') && m.evidence !== 'no-story-evidence')],
    ['Actions', countWhere(props, (m) => m.kind === 'action')],
    ['Props dropped', countWhere(props, (m) => m.kind === 'dropped')],
  ];

  return (
    <>
      <Section>
        <Row>
          <SectionTitle>Generated catalog</SectionTitle>
          <span style={{ flex: 1 }} />
          <a href={ROUTES.catalog} target="_blank" rel="noreferrer">
            catalog.json
          </a>
        </Row>
        <Muted>
          A2UI v1.0 catalog <Mono>{bundle.catalogId}</Mono>, derived from the component docgen and the
          stories of this Storybook.
        </Muted>
        <Stats>
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </Stats>
      </Section>
      <Section>
        <SectionTitle>Components</SectionTitle>
        {bundle.components.map((component) => (
          <Component key={component.name}>
            <summary>
              <strong>{component.name}</strong>
              <Ellipsis>{component.excluded ?? component.description}</Ellipsis>
              {component.excluded && <Tag tone="negative">excluded</Tag>}
            </summary>
            <Props>
              {component.props.map((prop) => {
                const mapping = describeMapping(prop.mapping);
                return (
                  <PropLine key={prop.name}>
                    <Row>
                      <Mono>{prop.name}</Mono>
                      <Tag tone={mapping.tone}>{mapping.label}</Tag>
                      <Ellipsis>{mapping.detail}</Ellipsis>
                    </Row>
                    <Muted>
                      <Mono>{prop.typeSummary}</Mono>
                    </Muted>
                  </PropLine>
                );
              })}
            </Props>
          </Component>
        ))}
      </Section>
    </>
  );
}
