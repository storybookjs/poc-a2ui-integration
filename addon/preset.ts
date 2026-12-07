import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';

import { getService } from 'storybook/internal/core-server';

import { type DocgenComponent, generateCatalog } from './catalog/generate.ts';
import type { CatalogBundle } from './catalog/model.ts';
import { EVENTS, ROUTES } from './constants.ts';
import { type GenerateRequest, generateSurface } from './server/agent.ts';
import { validateMessages } from './server/validate.ts';

interface Channel {
  on: (event: string, listener: (payload: never) => void) => void;
  emit: (event: string, payload: unknown) => void;
}

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

interface ServerApp {
  get: (path: string, handler: Handler) => void;
  post: (path: string, handler: Handler) => void;
}

interface DocgenService {
  queries: {
    docgenForAllComponents: {
      loaded: () => Promise<Record<string, DocgenComponent & { error?: unknown }>>;
    };
  };
}

const here = import.meta.dirname;
const cwd = process.cwd();
let port = 6006;
let serverChannel: Channel | undefined;

async function loadBundle(): Promise<CatalogBundle> {
  const docgen = getService('core/docgen', { internal: true }) as unknown as DocgenService;
  // The service returns its reactive state. The catalog is cloned downstream, which proxies do not survive.
  const snapshot: Record<string, DocgenComponent & { error?: unknown }> = JSON.parse(
    JSON.stringify(await docgen.queries.docgenForAllComponents.loaded())
  );
  const documented = Object.values(snapshot).filter((component) => component.argTypes && !component.error);
  const { name } = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
  return generateCatalog(documented, {
    catalogId: `http://localhost:${port}${ROUTES.catalog}`,
    title: `${name} components`,
    cwd,
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body, null, 2));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
  }
  return JSON.parse(body);
}

export const managerEntries = (entries: string[] = []) => [...entries, join(here, 'manager.tsx')];

export const stories = (entries: unknown[] = []) => [
  ...entries,
  join(here, 'preview/Composer.stories.tsx'),
];

export const experimental_devServer = (app: ServerApp, options: { port?: number }) => {
  port = options.port ?? port;

  app.get(ROUTES.bundle, async (_req, res) => sendJson(res, 200, await loadBundle()));
  app.get(ROUTES.catalog, async (_req, res) => sendJson(res, 200, (await loadBundle()).catalog));

  app.post(ROUTES.surface, async (req, res) => {
    try {
      const messages = await readJson(req);
      const error = validateMessages((await loadBundle()).catalog, messages);
      if (error) {
        sendJson(res, 422, { error });
        return;
      }
      serverChannel?.emit(EVENTS.externalSurface, { messages });
      sendJson(res, 200, { ok: true });
    } catch (error) {
      sendJson(res, 400, { error: (error as Error).message });
    }
  });

  return app;
};

export const experimental_serverChannel = (channel: Channel) => {
  serverChannel = channel;

  channel.on(EVENTS.generate, async (request: GenerateRequest) => {
    try {
      const outcome = await generateSurface(request, await loadBundle(), (progress) =>
        channel.emit(EVENTS.generateProgress, progress)
      );
      channel.emit(EVENTS.generateResult, outcome);
    } catch (error) {
      channel.emit(EVENTS.generateResult, { error: (error as Error).message });
    }
  });

  return channel;
};
