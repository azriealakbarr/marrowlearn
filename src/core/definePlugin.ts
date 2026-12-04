import type { DrillItem, MarrowAppPlugin } from './types'

/**
 * Checks a plugin against its own item/answer types, then erases them so plugins
 * with different types can share one registry (`readonly MarrowAppPlugin[]`).
 *
 * The cast is sound: the engine only passes items produced by a plugin's own source
 * to that same plugin's validator, hint provider and renderer.
 */
export function definePlugin<TItem extends DrillItem, TAnswer>(
  plugin: MarrowAppPlugin<TItem, TAnswer>,
): MarrowAppPlugin {
  return plugin as unknown as MarrowAppPlugin
}
