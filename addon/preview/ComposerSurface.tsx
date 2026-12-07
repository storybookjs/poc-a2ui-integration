import { type CSSProperties, useEffect, useState } from 'react';

import { A2uiSurface } from '@a2ui/react';
import { MessageProcessor, STRICT_VALIDATION } from '@a2ui/web_core/v1_0';
import { addons } from 'storybook/preview-api';

import { EVENTS, SURFACE_ID } from '../constants.ts';
import { Locator } from './Locator.tsx';
import type { Runtime } from './runtime.tsx';

type Surface = Parameters<typeof A2uiSurface>[0]['surface'];

type View = { state: 'empty' } | { state: 'rendered'; surface: Surface } | { state: 'rejected'; error: string };

const page: CSSProperties = { padding: 24, minHeight: '100vh', boxSizing: 'border-box' };

const notice: CSSProperties = {
  ...page,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  textAlign: 'center',
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  fontSize: 14,
  lineHeight: '20px',
  color: '#5b6474',
};

/**
 * Renders the A2UI messages the composer panel sends, through the official message processor and
 * React renderer, and reports back whether the renderer accepted them.
 */
export function ComposerSurface({ runtime }: { runtime: Runtime }) {
  const [messages, setMessages] = useState<unknown[]>([]);
  const [view, setView] = useState<View>({ state: 'empty' });

  useEffect(() => {
    const channel = addons.getChannel();
    const onRender = (payload: { messages: unknown[] }) => setMessages(payload.messages);
    channel.on(EVENTS.render, onRender);
    channel.emit(EVENTS.previewReady);
    return () => channel.off(EVENTS.render, onRender);
  }, []);

  useEffect(() => {
    const channel = addons.getChannel();
    if (messages.length === 0) {
      setView({ state: 'empty' });
      channel.emit(EVENTS.renderResult, {});
      return undefined;
    }
    const processor = new MessageProcessor(
      [runtime.catalog],
      (action) => channel.emit(EVENTS.action, action),
      { validationConfig: STRICT_VALIDATION }
    );
    try {
      processor.processMessages(messages as Parameters<typeof processor.processMessages>[0]);
      const surface = processor.model.surfacesMap.get(SURFACE_ID);
      setView(
        surface
          ? { state: 'rendered', surface: surface as Surface }
          : { state: 'rejected', error: `The messages did not create the surface "${SURFACE_ID}".` }
      );
      channel.emit(EVENTS.renderResult, {});
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      setView({ state: 'rejected', error: text });
      channel.emit(EVENTS.renderResult, { error: text });
    }
    return () => processor.dispose();
  }, [messages, runtime]);

  if (view.state === 'empty') {
    return (
      <div style={notice}>
        <strong style={{ color: '#131722', fontWeight: 600 }}>The surface is empty</strong>
        <span>Add a component in the A2UI panel, or describe the interface you want.</span>
      </div>
    );
  }
  if (view.state === 'rejected') {
    return (
      <div style={notice} role="alert">
        <strong style={{ color: '#bd3227', fontWeight: 600 }}>The renderer rejected this surface</strong>
        <span style={{ maxWidth: 640 }}>{view.error}</span>
      </div>
    );
  }
  return (
    <div style={page}>
      <A2uiSurface surface={view.surface} />
      <Locator stories={runtime.stories} />
    </div>
  );
}
