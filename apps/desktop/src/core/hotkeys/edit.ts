// Pure: preview a binding change before saving it. Conflicts block saving.
import { normalizeAccelerator } from './accelerator';
import {
  type HotkeyAction,
  type HotkeyConflict,
  resolveHotkeys,
  type UserBindings,
} from './resolve';

/** `string` = bind to this key, `null` = unbound, `'default'` = drop the override. */
export type BindingChange = string | null | 'default';

export interface BindingPreview {
  /** User bindings after the change (what would be saved). */
  user: Record<string, string | null>;
  /** The accelerator the action would end up with (null = unbound). */
  effective: string | null;
  /** Conflicts that involve the changed action (other conflicts are not this edit's fault). */
  conflicts: HotkeyConflict[];
  invalid: boolean;
  canSave: boolean;
}

/** Applies `change` for `actionId` to `user` and checks the result. */
export function previewBinding(
  actions: readonly HotkeyAction[],
  user: UserBindings,
  actionId: string,
  change: BindingChange,
): BindingPreview {
  const next: Record<string, string | null> = { ...user };
  if (change === 'default') delete next[actionId];
  else next[actionId] = change;
  const action = actions.find((a) => a.id === actionId);
  const raw = Object.hasOwn(next, actionId)
    ? (next[actionId] ?? null)
    : (action?.defaultBinding ?? null);
  const effective = raw?.trim() || null;
  const resolution = resolveHotkeys(actions, next);
  const conflicts = resolution.conflicts.filter((c) => c.actionIds.includes(actionId));
  const invalid =
    effective !== null &&
    (normalizeAccelerator(effective) === null ||
      resolution.invalid.some((i) => i.actionId === actionId));
  return {
    user: next,
    effective,
    conflicts,
    invalid,
    canSave: !!action && conflicts.length === 0 && !invalid,
  };
}
