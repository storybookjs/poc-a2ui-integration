import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { PlusIcon, TrashIcon, UndoIcon } from '@storybook/icons';
import {
  Button,
  EmptyTabContent,
  Form,
  ScrollArea,
  SyntaxHighlighter,
  TabsView,
} from 'storybook/internal/components';
import { addons, types, useChannel, useStorybookApi, useStorybookState } from 'storybook/manager-api';
import { styled } from 'storybook/theming/emotion';

import type { CatalogBundle, SurfaceState } from './catalog/model.ts';
import { ADDON_ID, COMPOSER_STORY_ID, EVENTS, PANEL_ID, ROOT_ID, ROUTES } from './constants.ts';
import { CatalogTab } from './manager/CatalogTab.tsx';
import { Inspector } from './manager/Inspector.tsx';
import { Layers } from './manager/Layers.tsx';
import { Chips, Key, Mono, Muted, Panel, Problem, Row, Section, SectionTitle, Spacer, Success } from './manager/styles.ts';
import type { GenerateOutcome, GenerateProgress } from './server/agent.ts';
import {
  addComponent,
  childSlot,
  emptySurface,
  fromMessages,
  layers as toLayers,
  moveComponent,
  removeComponent,
  setProp,
  specLookup,
  toMessages,
} from './surface/state.ts';

const STORAGE_KEY = `${ADDON_ID}/surface`;

type Generation =
  | { state: 'idle' }
  | { state: 'running'; startedAt: number; progress?: GenerateProgress }
  | { state: 'done'; outcome: GenerateOutcome }
  | { state: 'failed'; error: string };

interface SurfaceEvent {
  at: string;
  title: string;
  detail?: unknown;
}

function readStoredSurface(): SurfaceState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? (JSON.parse(stored) as SurfaceState) : emptySurface;
  } catch {
    return emptySurface;
  }
}

/**
 * Fills the panel's scroll viewport, so the prompt and the tab bar stay in place while a tab scrolls.
 * It stays mounted while another addon panel is active, to keep the prompt and the event log.
 */
const PanelRoot = styled.div({
  flex: 1,
  minWidth: 0,
  height: '100%',
  '&[hidden]': { display: 'none' },
});

const Tabs = styled.div({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
});

const EventList = styled.ol(({ theme }) => ({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  '& > li': {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    padding: '10px 16px',
    borderBottom: `1px solid ${theme.appBorderColor}`,
  },
  '& pre': {
    margin: 0,
    padding: 0,
    fontFamily: theme.typography.fonts.mono,
    fontSize: theme.typography.size.s1,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
}));

function GenerationStatus({ generation }: { generation: Generation }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (generation.state !== 'running') {
      return undefined;
    }
    const timer = setInterval(() => tick((count) => count + 1), 1000);
    return () => clearInterval(timer);
  }, [generation.state]);

  if (generation.state === 'running') {
    const seconds = Math.round((Date.now() - generation.startedAt) / 1000);
    const { progress } = generation;
    return (
      <Muted role="status">
        {progress?.stage === 'rejected'
          ? `The renderer rejected attempt ${progress.attempt}. Sending the error back to the model. ${seconds} s`
          : `Asking the model, attempt ${progress?.attempt ?? 1}. ${seconds} s`}
      </Muted>
    );
  }
  if (generation.state === 'done') {
    const { attempts, durationMs } = generation.outcome;
    return (
      <Muted role="status">
        Generated in {(durationMs / 1000).toFixed(1)} s, accepted on attempt {attempts}.
      </Muted>
    );
  }
  return null;
}

function ComposerPanel() {
  const [bundle, setBundle] = useState<CatalogBundle>();
  const [loadError, setLoadError] = useState<string>();
  const [surface, setSurface] = useState<SurfaceState>(readStoredSurface);
  const [cleared, setCleared] = useState<SurfaceState>();
  const [selectedId, setSelectedId] = useState<string>();
  const [prompt, setPrompt] = useState('');
  const [generation, setGeneration] = useState<Generation>({ state: 'idle' });
  const [renderError, setRenderError] = useState<string>();
  const [events, setEvents] = useState<SurfaceEvent[]>([]);

  const logEvent = useCallback((title: string, detail?: unknown) => {
    const at = new Date().toLocaleTimeString();
    setEvents((current) => [{ at, title, detail }, ...current].slice(0, 50));
  }, []);

  const messages = useMemo(() => (bundle ? toMessages(surface, bundle.catalogId) : []), [surface, bundle]);

  const emit = useChannel(
    {
      [EVENTS.previewReady]: () => emit(EVENTS.render, { messages }),
      [EVENTS.renderResult]: ({ error }: { error?: string }) => setRenderError(error),
      [EVENTS.action]: (action: unknown) => logEvent('Action sent to the agent', action),
      [EVENTS.generateProgress]: (progress: GenerateProgress) =>
        setGeneration((current) => (current.state === 'running' ? { ...current, progress } : current)),
      [EVENTS.generateResult]: (result: GenerateOutcome | { error: string }) => {
        if ('error' in result) {
          setGeneration({ state: 'failed', error: result.error });
          return;
        }
        setGeneration({ state: 'done', outcome: result });
        setSurface(fromMessages(result.messages));
        setSelectedId(undefined);
        result.rejections.forEach((error, index) =>
          logEvent(`The renderer rejected attempt ${index + 1}, and the model corrected it`, error)
        );
      },
      [EVENTS.externalSurface]: (payload: { messages: unknown[] }) => {
        setSurface(fromMessages(payload.messages));
        setSelectedId(undefined);
        logEvent('Surface pushed by an external agent');
      },
    },
    [messages, logEvent]
  );

  useEffect(() => {
    fetch(ROUTES.bundle)
      .then((response) => response.json())
      .then(setBundle)
      .catch((error: Error) => setLoadError(error.message));
  }, []);

  useEffect(() => {
    emit(EVENTS.render, { messages });
  }, [emit, messages]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(surface));
  }, [surface]);

  if (loadError) {
    return <Problem style={{ margin: 16 }}>The catalog could not be loaded: {loadError}</Problem>;
  }
  if (!bundle) {
    return <Muted style={{ display: 'block', padding: 16 }}>Generating the catalog from docgen…</Muted>;
  }

  const lookup = specLookup(bundle);
  const offered = bundle.components.filter((component) => !component.excluded);
  const surfaceLayers = toLayers(surface, lookup);
  const selected = surface.components.find((component) => component.id === selectedId);
  const selectedSpec = selected ? lookup(selected.component) : undefined;
  const selectedLayer = surfaceLayers.find((layer) => layer.component.id === selectedId);
  const targetId = selected && childSlot(selectedSpec) ? selected.id : (selectedLayer?.parentId ?? ROOT_ID);
  const target = surface.components.find((component) => component.id === targetId);
  const running = generation.state === 'running';

  const generate = () => {
    if (prompt.trim() === '' || running) {
      return;
    }
    setGeneration({ state: 'running', startedAt: Date.now() });
    emit(EVENTS.generate, {
      prompt: prompt.trim(),
      current: surface.components.length ? surface : undefined,
    });
  };

  const clear = () => {
    setCleared(surface);
    setSurface(emptySurface);
    setSelectedId(undefined);
    setGeneration({ state: 'idle' });
  };

  const restore = () => {
    if (cleared) {
      setSurface(cleared);
      setCleared(undefined);
    }
  };

  const remove = (id: string) => {
    if (id === ROOT_ID) {
      clear();
      return;
    }
    setSurface(removeComponent(surface, id, bundle));
    if (selectedId === id) {
      setSelectedId(undefined);
    }
  };

  const composeTab = (
    <ScrollArea vertical>
      <Section>
        <Row>
          <SectionTitle>Add a component</SectionTitle>
          <Spacer />
          {target && (
            <Muted>
              into <Mono>{target.component}</Mono> ({target.id})
            </Muted>
          )}
        </Row>
        <Chips>
          {offered.map((spec) => (
            <Button
              key={spec.name}
              variant="outline"
              size="small"
              ariaLabel={`Add ${spec.name}`}
              tooltip={spec.description}
              onClick={() => {
                const added = addComponent(surface, spec, bundle, target?.id);
                setSurface(added.surface);
                setSelectedId(added.id);
              }}
            >
              <PlusIcon />
              {spec.name}
            </Button>
          ))}
        </Chips>
      </Section>
      <Section>
        <SectionTitle>Surface</SectionTitle>
        {surfaceLayers.length === 0 ? (
          <Muted>Nothing on the surface yet.</Muted>
        ) : (
          <>
            <Muted>
              Hold <Key>Alt</Key> and hover the canvas to see which component an element is. Click it to open its
              stories.
            </Muted>
            <Layers
              layers={surfaceLayers}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onMove={(id, delta) => setSurface(moveComponent(surface, id, delta, bundle))}
              onRemove={remove}
            />
          </>
        )}
      </Section>
      {selected && selectedSpec && (
        <Section>
          <Row>
            <SectionTitle>{selected.component} props</SectionTitle>
            <Spacer />
            <Muted>
              <Mono>{selected.id}</Mono>
            </Muted>
          </Row>
          <Inspector
            component={selected}
            spec={selectedSpec}
            onChange={(name, value) => setSurface(setProp(surface, selected.id, name, value))}
          />
        </Section>
      )}
    </ScrollArea>
  );

  const payloadTab = (
    <ScrollArea vertical>
      <Section>
        {messages.length === 0 ? (
          <Muted>The payload appears once the surface has a component.</Muted>
        ) : renderError ? (
          <Problem role="alert">The A2UI renderer rejected this payload: {renderError}</Problem>
        ) : (
          <Success>The A2UI renderer accepted this payload under its strict validation rules.</Success>
        )}
        {messages.length > 0 && (
          <SyntaxHighlighter language="json" copyable bordered padded>
            {JSON.stringify(messages, null, 2)}
          </SyntaxHighlighter>
        )}
      </Section>
    </ScrollArea>
  );

  const eventsTab = (
    <ScrollArea vertical>
      {events.length === 0 ? (
        <Section>
          <Muted>Actions the surface sends to the agent show up here, for example a button click.</Muted>
        </Section>
      ) : (
        <EventList>
          {events.map((event, index) => (
            <li key={`${event.at}-${index}`}>
              <Row>
                <strong>{event.title}</strong>
                <Spacer />
                <Muted>{event.at}</Muted>
              </Row>
              {event.detail !== undefined && <pre>{JSON.stringify(event.detail, null, 2)}</pre>}
            </li>
          ))}
        </EventList>
      )}
    </ScrollArea>
  );

  return (
    <Panel>
      <Section>
        <Form.Textarea
          size="100%"
          aria-label="Describe the interface"
          placeholder={
            surface.components.length
              ? 'Describe a change, for example: make the chart taller and add a refunds stat'
              : 'Describe the interface, for example: a sales dashboard with four KPIs, a weekly orders chart and a top customers table'
          }
          value={prompt}
          minRows={3}
          maxRows={6}
          disabled={running}
          onChange={(event) => setPrompt(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              generate();
            }
          }}
        />
        <Row>
          {cleared && surface.components.length === 0 ? (
            <Button variant="outline" size="small" ariaLabel={false} onClick={restore}>
              <UndoIcon />
              Restore canvas
            </Button>
          ) : (
            <Button
              variant="outline"
              size="small"
              ariaLabel={false}
              disabled={running || surface.components.length === 0}
              onClick={clear}
            >
              <TrashIcon />
              Clear canvas
            </Button>
          )}
          <Spacer />
          <Button
            variant="solid"
            size="small"
            ariaLabel={false}
            disabled={running || prompt.trim() === ''}
            onClick={generate}
          >
            {running ? 'Generating…' : surface.components.length ? 'Update surface' : 'Generate surface'}
          </Button>
        </Row>
        <GenerationStatus generation={generation} />
        {generation.state === 'failed' && <Problem role="alert">{generation.error}</Problem>}
      </Section>
      <Tabs>
        <TabsView
          defaultSelected="compose"
          tabs={[
            { id: 'compose', title: 'Compose', children: composeTab },
            { id: 'catalog', title: 'Catalog', children: <ScrollArea vertical><CatalogTab bundle={bundle} /></ScrollArea> },
            { id: 'payload', title: 'Payload', children: payloadTab },
            { id: 'events', title: `Events${events.length ? ` (${events.length})` : ''}`, children: eventsTab },
          ]}
        />
      </Tabs>
    </Panel>
  );
}

function PanelContent() {
  const api = useStorybookApi();
  const { storyId } = useStorybookState();

  // Storybook keeps a panel selected after a story hides it, which leaves the panel area blank.
  // The selection survives a reload, so the panel to go back to can be this one. It has nothing
  // to show on another story, and the first panel takes its place.
  useEffect(() => {
    if (storyId !== COMPOSER_STORY_ID) {
      return undefined;
    }
    const previous = api.getSelectedPanel();
    const elsewhere = previous === PANEL_ID ? Object.keys(api.getElements(types.PANEL))[0] : previous;
    api.setSelectedPanel(PANEL_ID);
    return () => api.setSelectedPanel(elsewhere);
  }, [api, storyId]);

  if (storyId !== COMPOSER_STORY_ID) {
    return (
      <EmptyTabContent
        title="Compose a surface from your components"
        description="The A2UI composer renders agent-built interfaces with the components of this Storybook."
        footer={
          <Button variant="solid" size="small" ariaLabel={false} onClick={() => api.selectStory(COMPOSER_STORY_ID)}>
            Open the composer
          </Button>
        }
      />
    );
  }
  return <ComposerPanel />;
}

addons.register(ADDON_ID, (api) => {
  // The preview hears a key only while it has the focus, which the panel takes on every click.
  const forwardAlt = (event: KeyboardEvent) => {
    if (event.key === 'Alt' && !event.repeat && api.getUrlState().storyId === COMPOSER_STORY_ID) {
      api.emit(EVENTS.locatorKey, event.type === 'keydown');
    }
  };
  window.addEventListener('keydown', forwardAlt);
  window.addEventListener('keyup', forwardAlt);

  addons.add(PANEL_ID, {
    type: types.PANEL,
    title: 'A2UI',
    render: ({ active }) => (
      <PanelRoot hidden={!active}>
        <PanelContent />
      </PanelRoot>
    ),
  });
});
