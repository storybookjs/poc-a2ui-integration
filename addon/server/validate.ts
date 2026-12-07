import { Catalog, MessageProcessor, STRICT_VALIDATION } from '@a2ui/web_core/v1_0';

import type { JsonSchema } from '../catalog/model.ts';

/**
 * Runs A2UI messages through the official message processor under its strict rules: every component
 * must exist in the catalog, match its schema and be reachable from `root`.
 *
 * Returns the processor's error text, or `undefined` when the messages are valid.
 */
export function validateMessages(catalog: JsonSchema | JsonSchema[], messages: unknown): string | undefined {
  type RenderableCatalog = ConstructorParameters<typeof MessageProcessor>[0][number];
  // The catalogs declare no functions, so the schema-only form `fromJson` returns is complete.
  const loaded = [catalog]
    .flat()
    .map((document) => Catalog.fromJson(structuredClone(document)) as unknown as RenderableCatalog);
  const processor = new MessageProcessor(loaded, undefined, { validationConfig: STRICT_VALIDATION });
  try {
    processor.processMessages(messages as Parameters<typeof processor.processMessages>[0]);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  } finally {
    processor.dispose();
  }
}
