import { type CSSProperties, useEffect, useRef, useState } from 'react';

import { SELECT_STORY } from 'storybook/internal/core-events';
import { addons } from 'storybook/preview-api';

import { EVENTS } from '../constants.ts';
import type { Runtime } from './runtime.tsx';

/** The element the A2UI renderer puts around every component. It carries the node it renders. */
interface HostElement extends HTMLElement {
  node?: { componentId: string; type: string };
}

interface Located {
  host: HostElement;
  id: string;
  name: string;
  rect: DOMRect;
  /** The components around it, from the root down to its parent. */
  path: string[];
  /** The components placed directly inside it, with how often each occurs. */
  contains: [name: string, count: number][];
}

const CARD_WIDTH = 320;
const CARD_ROOM = 132;
const GAP = 6;
const ACCENT = '#ff4785';

const layer: CSSProperties = { position: 'fixed', inset: 0, zIndex: 2147483647, pointerEvents: 'none' };

const outline: CSSProperties = {
  position: 'fixed',
  boxSizing: 'border-box',
  border: `2px solid ${ACCENT}`,
  borderRadius: 4,
  background: 'rgba(255, 71, 133, 0.08)',
};

const card: CSSProperties = {
  position: 'fixed',
  boxSizing: 'border-box',
  width: 'max-content',
  maxWidth: CARD_WIDTH,
  padding: '8px 10px',
  borderRadius: 6,
  background: '#14171f',
  boxShadow: '0 6px 20px rgba(0, 0, 0, 0.28)',
  color: '#ffffff',
  fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  fontSize: 12,
  lineHeight: '18px',
  textAlign: 'left',
};

const title: CSSProperties = { display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13, fontWeight: 600 };
const identifier: CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11, fontWeight: 400 };
const facts: CSSProperties = { display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 10, margin: '4px 0 0' };
const muted: CSSProperties = { margin: 0, color: '#a6aebd' };
const hint: CSSProperties = { marginTop: 6, paddingTop: 6, borderTop: '1px solid rgba(255, 255, 255, 0.14)', color: '#ff8db1' };

function hostOf(element: Element | null): HostElement | undefined {
  for (let current = element; current; current = current.parentElement) {
    if ((current as HostElement).node?.componentId) {
      return current as HostElement;
    }
  }
  return undefined;
}

function describe(host: HostElement): Located | undefined {
  if (!host.node) {
    return undefined;
  }
  // The host has `display: contents`, so it has no box of its own to measure.
  const contents = document.createRange();
  contents.selectNodeContents(host);

  const path: string[] = [];
  for (let parent = hostOf(host.parentElement); parent?.node; parent = hostOf(parent.parentElement)) {
    path.unshift(parent.node.type);
  }

  const contains = new Map<string, number>();
  for (const inner of host.querySelectorAll<HostElement>('*')) {
    if (inner.node?.componentId && hostOf(inner.parentElement) === host) {
      contains.set(inner.node.type, (contains.get(inner.node.type) ?? 0) + 1);
    }
  }

  return {
    host,
    id: host.node.componentId,
    name: host.node.type,
    rect: contents.getBoundingClientRect(),
    path,
    contains: [...contains],
  };
}

function place(rect: DOMRect): CSSProperties {
  const { clientWidth, clientHeight } = document.documentElement;
  const left = Math.max(8, Math.min(rect.left, clientWidth - CARD_WIDTH - 8));
  if (rect.top >= CARD_ROOM) {
    return { left, bottom: clientHeight - rect.top + GAP };
  }
  if (clientHeight - rect.bottom >= CARD_ROOM) {
    return { left, top: rect.bottom + GAP };
  }
  return { left: left + 8, top: Math.max(rect.top, 0) + 8 };
}

/**
 * While the Alt key is held, outlines the component under the pointer and names it, its stories and
 * its place on the surface. A click then opens the first story of that component.
 */
export function Locator({ stories }: { stories: Runtime['stories'] }) {
  const [located, setLocated] = useState<Located>();
  const pointer = useRef<{ x: number; y: number }>(undefined);

  useEffect(() => {
    const channel = addons.getChannel();

    const show = (element: Element | null) =>
      setLocated((current) => {
        const host = hostOf(element);
        return host === current?.host ? current : host && describe(host);
      });
    const underPointer = () =>
      pointer.current ? document.elementFromPoint(pointer.current.x, pointer.current.y) : null;
    const setHeld = (held: boolean) => show(held ? underPointer() : null);

    const onMove = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
      show(event.altKey ? (event.target as Element) : null);
    };
    const onLeave = () => {
      pointer.current = undefined;
      show(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Alt') {
        setHeld(event.type === 'keydown');
      }
    };
    const onScroll = () =>
      setLocated((current) => {
        const host = current && hostOf(underPointer());
        return host ? describe(host) : undefined;
      });
    const onBlur = () => show(null);
    const onClick = (event: MouseEvent) => {
      const host = event.altKey ? hostOf(event.target as Element) : undefined;
      const story = host?.node && stories[host.node.type]?.[0];
      if (story) {
        event.preventDefault();
        event.stopPropagation();
        channel.emit(SELECT_STORY, { storyId: story.id });
      }
    };

    document.addEventListener('pointermove', onMove, true);
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('click', onClick, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('blur', onBlur);
    channel.on(EVENTS.locatorKey, setHeld);
    return () => {
      document.removeEventListener('pointermove', onMove, true);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('blur', onBlur);
      channel.off(EVENTS.locatorKey, setHeld);
    };
  }, [stories]);

  if (!located) {
    return null;
  }

  const { rect, name, id, path, contains } = located;
  const links = stories[name] ?? [];

  return (
    <div style={layer} role="tooltip">
      {links.length > 0 && <style>{'* { cursor: pointer !important; }'}</style>}
      <div style={{ ...outline, top: rect.top, left: rect.left, width: rect.width, height: rect.height }} />
      <div style={{ ...card, ...place(rect) }}>
        <div style={title}>
          {name}
          <code style={{ ...muted, ...identifier }}>{id}</code>
        </div>
        <dl style={facts}>
          {path.length > 0 && (
            <>
              <dt style={muted}>Inside</dt>
              <dd style={{ margin: 0 }}>{path.join(' › ')}</dd>
            </>
          )}
          {contains.length > 0 && (
            <>
              <dt style={muted}>Contains</dt>
              <dd style={{ margin: 0 }}>
                {contains.map(([inner, count]) => (count > 1 ? `${inner} ×${count}` : inner)).join(', ')}
              </dd>
            </>
          )}
          {links.length > 0 && (
            <>
              <dt style={muted}>Stories</dt>
              <dd style={{ margin: 0 }}>{links.map((link) => link.name).join(', ')}</dd>
            </>
          )}
        </dl>
        {links.length > 0 && (
          <div style={hint}>
            Click to open {name} / {links[0].name}
          </div>
        )}
      </div>
    </div>
  );
}
