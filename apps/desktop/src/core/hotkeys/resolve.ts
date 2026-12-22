// Pure: hotkey actions (built-in + features) + user overrides → bindings to register + problems.
import type { GameId } from '@uberexile/domain';
import type { ComponentType } from 'react';

import { normalizeAccelerator } from './accelerator';
import type { DynamicHotkeyActions, HotkeyActionDefinition } from './types';

/** A hotkey action with its global id (`<featureId>.<actionId>`). */
export interface HotkeyAction extends Omit<HotkeyActionDefinition, 'id'> {
  id: string;
}

export interface HotkeySource {
  id: string;
  /** Group heading in the binding editor. */
  title?: string;
  /** Its icon next to that heading. */
  icon?: ComponentType<{ size?: number; className?: string }>;
  hotkeyActions?: readonly HotkeyActionDefinition[];
  dynamicHotkeyActions?: DynamicHotkeyActions;
  /** Games whose hotkeys this source provides; missing = every game. */
  games?: readonly GameId[];
}

/** Global id → accelerator; null = unbound. Missing = the action's default binding. */
export type UserBindings = Readonly<Record<string, string | null>>;

export interface ResolvedBinding {
  action: HotkeyAction;
  /** Trimmed accelerator as the user/feature wrote it (passed to the plugin). */
  accelerator: string;
  /** Canonical form, used to detect conflicts. */
  key: string;
  source: 'default' | 'user';
}

export interface HotkeyConflict {
  key: string;
  /** All actions bound to this key, in resolution order. */
  actionIds: string[];
  /** The one that gets the key: the first user binding, else the first action. */
  winner: string;
}

export interface HotkeyResolution {
  /** Conflict-free, ready to register. */
  bindings: ResolvedBinding[];
  conflicts: HotkeyConflict[];
  invalid: { actionId: string; accelerator: string }[];
}

/** The sources whose actions apply while `game` is the current game. */
export const sourcesFor = <T extends HotkeySource>(features: readonly T[], game: GameId): T[] =>
  features.filter((f) => f.games?.includes(game) ?? true);

/** Static + current dynamic actions of one source. */
export const sourceActions = (f: HotkeySource): readonly HotkeyActionDefinition[] => [
  ...(f.hotkeyActions ?? []),
  ...(f.dynamicHotkeyActions?.get() ?? []),
];

/** Flattens feature actions to global ids; duplicates after the first are dropped. */
export function collectHotkeyActions(
  builtIns: readonly HotkeyAction[],
  features: readonly HotkeySource[],
): HotkeyAction[] {
  const out: HotkeyAction[] = [];
  const seen = new Set<string>();
  const add = (a: HotkeyAction) => {
    if (seen.has(a.id)) return;
    seen.add(a.id);
    out.push(a);
  };
  for (const a of builtIns) add(a);
  for (const f of features) {
    for (const a of sourceActions(f)) add({ ...a, id: `${f.id}.${a.id}` });
  }
  return out;
}

export function resolveHotkeys(
  actions: readonly HotkeyAction[],
  user: UserBindings,
): HotkeyResolution {
  const invalid: HotkeyResolution['invalid'] = [];
  const byKey = new Map<string, ResolvedBinding[]>();

  for (const action of actions) {
    const hasOverride = Object.hasOwn(user, action.id);
    const raw = hasOverride ? user[action.id] : action.defaultBinding;
    if (raw === null || raw === undefined) continue;
    const accelerator = raw.trim();
    const key = normalizeAccelerator(accelerator);
    if (key === null) {
      invalid.push({ actionId: action.id, accelerator: raw });
      continue;
    }
    const binding: ResolvedBinding = {
      action,
      accelerator,
      key,
      source: hasOverride ? 'user' : 'default',
    };
    const group = byKey.get(key);
    if (group) group.push(binding);
    else byKey.set(key, [binding]);
  }

  const bindings: ResolvedBinding[] = [];
  const conflicts: HotkeyConflict[] = [];
  for (const [key, group] of byKey) {
    const winner = group.find((b) => b.source === 'user') ?? (group[0] as ResolvedBinding);
    bindings.push(winner);
    if (group.length > 1) {
      conflicts.push({ key, actionIds: group.map((b) => b.action.id), winner: winner.action.id });
    }
  }
  return { bindings, conflicts, invalid };
}
