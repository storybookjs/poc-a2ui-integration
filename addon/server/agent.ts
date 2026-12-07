import { spawn } from 'node:child_process';

import type { CatalogBundle, SurfaceState } from '../catalog/model.ts';
import { ROOT_ID, SURFACE_ID } from '../constants.ts';
import { validateMessages } from './validate.ts';

const MAX_ATTEMPTS = 3;
const MODEL = process.env.A2UI_AGENT_MODEL ?? 'sonnet';

export interface GenerateRequest {
  prompt: string;
  /** The surface on screen, when the request should change it instead of starting over. */
  current?: SurfaceState;
}

export type GenerateProgress =
  | { stage: 'asking'; attempt: number }
  | { stage: 'rejected'; attempt: number; error: string };

export interface GenerateOutcome {
  messages: unknown[];
  attempts: number;
  /** The validator error of each reply that was sent back to the model, in order. */
  rejections: string[];
  durationMs: number;
}

function systemPrompt({ catalog, catalogId }: CatalogBundle): string {
  const shape = [
    {
      version: '1.0',
      createSurface: { surfaceId: SURFACE_ID, catalogId, components: [], dataModel: {} },
    },
  ];
  return [
    'You design user interfaces as A2UI v1.0 messages for a renderer that knows only the catalog below.',
    'Reply with one JSON array that holds exactly one `createSurface` message. No prose and no code fence.',
    '',
    `Message shape: ${JSON.stringify(shape)}`,
    '',
    'Rules:',
    '- `components` is a flat list. Each entry has a unique `id`, a `component` name from the catalog and the props of that component.',
    `- Exactly one component has the id \`${ROOT_ID}\`.`,
    '- An id is an identifier: letters, digits and underscores only. No hyphens.',
    '- A container references its children by id. Never nest a component object inside another.',
    '- Every component must be reachable from the root.',
    '- Invent realistic sample data when the request gives none.',
    String(catalog.instructions ?? ''),
    '',
    `Catalog: ${JSON.stringify(catalog)}`,
  ].join('\n');
}

function userPrompt({ prompt, current }: GenerateRequest, rejection?: { reply: string; error: string }): string {
  return [
    current?.components.length
      ? `The surface currently shows these components. Change them to fulfil the request:\n${JSON.stringify(current.components)}`
      : '',
    `Request: ${prompt}`,
    rejection
      ? `Your previous reply was rejected by the renderer.\nReply: ${rejection.reply}\nError: ${rejection.error}\nSend the corrected JSON array.`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

function askClaude(system: string, user: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'claude',
      [
        '-p',
        '--setting-sources',
        '',
        '--strict-mcp-config',
        '--tools',
        '',
        '--no-session-persistence',
        '--model',
        MODEL,
        '--system-prompt',
        system,
        '--output-format',
        'json',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', (error) =>
      reject(new Error(`Could not start the \`claude\` CLI: ${error.message}`))
    );
    child.on('close', () => {
      try {
        const reply = JSON.parse(stdout);
        if (reply.is_error) {
          reject(new Error(String(reply.result)));
        } else {
          resolve(String(reply.result));
        }
      } catch {
        reject(new Error(stderr.trim() || stdout.trim() || 'The `claude` CLI returned no output.'));
      }
    });
    child.stdin.end(user);
  });
}

function parseMessages(reply: string): unknown[] {
  const json = reply.replace(/^\s*```(?:json)?\s*/, '').replace(/\s*```\s*$/, '');
  const parsed: unknown = JSON.parse(json);
  return Array.isArray(parsed) ? parsed : [parsed];
}

function check(reply: string, bundle: CatalogBundle): { messages: unknown[] } | { error: string } {
  let messages: unknown[];
  try {
    messages = parseMessages(reply);
  } catch (error) {
    return { error: `The reply is not valid JSON: ${(error as Error).message}` };
  }
  const error = validateMessages(bundle.catalog, messages);
  return error ? { error } : { messages };
}

/**
 * Asks the model for a surface and hands every reply to the official validator. A rejected reply
 * goes back to the model together with the validator's error, up to {@link MAX_ATTEMPTS} times.
 */
export async function generateSurface(
  request: GenerateRequest,
  bundle: CatalogBundle,
  onProgress: (progress: GenerateProgress) => void
): Promise<GenerateOutcome> {
  const started = performance.now();
  const system = systemPrompt(bundle);
  const rejections: string[] = [];
  let rejection: { reply: string; error: string } | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    onProgress({ stage: 'asking', attempt });
    const reply = await askClaude(system, userPrompt(request, rejection));
    const result = check(reply, bundle);
    if ('messages' in result) {
      return {
        messages: result.messages,
        attempts: attempt,
        rejections,
        durationMs: Math.round(performance.now() - started),
      };
    }
    rejection = { reply, error: result.error };
    rejections.push(result.error);
    onProgress({ stage: 'rejected', attempt, error: result.error });
  }
  throw new Error(`The model did not produce a valid surface in ${MAX_ATTEMPTS} attempts. Last error: ${rejection?.error}`);
}
