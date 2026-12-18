// Hotkeys cheat sheet: every bound key of the current game, by tool or as one list.
import type { HotkeyAction, ResolvedBinding } from '@/core/hotkeys';
import type { ImageSpec } from '../image/spec';
import type { HotkeysOptions } from '../settings';
import type { ExportContext, HotkeyGroup } from './context';
import { GAME_NAME } from './format';

/** The Hotkeys page's own actions are the custom chat commands. */
const COMMANDS_GROUP = 'hotkeys';

/** `item-inspector.price-check` → `item-inspector`; built-ins without a dot are their own group. */
const groupOf = (a: HotkeyAction): string => {
  const dot = a.id.indexOf('.');
  return dot < 0 ? a.id : a.id.slice(0, dot);
};

/** Bound keys grouped by tool, in catalog order. `format` turns an accelerator into key text. */
export function hotkeyGroups(
  bindings: readonly ResolvedBinding[],
  titles: Readonly<Record<string, string>>,
  format: (accelerator: string) => string,
): HotkeyGroup[] {
  const byGroup = new Map<string, HotkeyGroup>();
  for (const b of bindings) {
    const id = groupOf(b.action);
    const commands = id === COMMANDS_GROUP;
    const g = byGroup.get(id) ?? {
      title: commands ? 'Chat commands' : (titles[id] ?? id),
      commands,
      keys: [],
    };
    g.keys.push({ action: b.action.title, key: format(b.accelerator) });
    byGroup.set(id, g);
  }
  return [...byGroup.values()];
}

export function buildHotkeys(ctx: ExportContext, o: HotkeysOptions): ImageSpec {
  const groups = ctx.hotkeys.filter((g) => o.include.includes(g.commands ? 'commands' : 'tools'));
  const keys = groups.reduce((n, g) => n + g.keys.length, 0);
  const spec: ImageSpec = {
    title: 'My hotkeys',
    subtitle: [`UberExile for ${GAME_NAME[ctx.game]}`, `${keys} ${keys === 1 ? 'key' : 'keys'}`],
    tiles: [],
    panels: [],
  };
  if (keys === 0) return { ...spec, empty: 'No keys bound' };
  spec.panels = [
    {
      kind: 'keys',
      groups:
        o.layout === 'list'
          ? [{ title: 'All keys', keys: groups.flatMap((g) => g.keys) }]
          : groups.map((g) => ({ title: g.title, keys: g.keys })),
    },
  ];
  return spec;
}
