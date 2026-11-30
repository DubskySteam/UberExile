import { useMemo } from 'react';
import { create } from 'zustand';
import { SETTINGS_KEYS, writeSettingsKey } from '@/core/storage';
import {
  applySettingsPatch,
  type FeatureSettingsDefinition,
  resolveFeatureSettings,
  type SettingsPatch,
  type StoredFeatureSettings,
} from './feature-resolve';

const KEY = SETTINGS_KEYS.features;
const SAVE_DEBOUNCE_MS = 300;

/** Anything with an id + settings; a FeatureDefinition that declares `settings` fits. */
export interface FeatureSettingsOwner<S> {
  id: string;
  settings: FeatureSettingsDefinition<S>;
}

/** Raw entries as on disk, keyed by feature id. Resolved lazily per feature definition. */
const useEntries = create<{ entries: Record<string, unknown> }>(() => ({ entries: {} }));

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    flushFeatureSettings().catch((e) => console.error('saving feature settings failed', e));
  }, SAVE_DEBOUNCE_MS);
}

/** Writes pending feature settings now. Each write carries the full latest state. */
export async function flushFeatureSettings(): Promise<void> {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  await writeSettingsKey(KEY, useEntries.getState().entries);
}

/**
 * Called by `loadSettings()`. Unknown ids are kept so a disabled feature doesn't lose data.
 * Entries updated in memory before the load win over disk; they are saved on the next flush.
 */
export function loadFeatureSettings(raw: unknown): void {
  const disk =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  useEntries.setState((s) => ({ entries: { ...disk, ...s.entries } }));
}

/** Resets memory (tests only). */
export function resetFeatureSettingsForTests(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  useEntries.setState({ entries: {} });
}

export function getFeatureSettings<S>(owner: FeatureSettingsOwner<S>): S {
  return resolveFeatureSettings(owner.settings, useEntries.getState().entries[owner.id]);
}

/** Applies a patch in memory immediately (validated; invalid fields reset) and saves debounced. */
export function updateFeatureSettings<S>(
  owner: FeatureSettingsOwner<S>,
  patch: SettingsPatch<S>,
): S {
  const next = resolveFeatureSettings(owner.settings, {
    version: owner.settings.version,
    value: applySettingsPatch(getFeatureSettings(owner), patch),
  } satisfies StoredFeatureSettings);
  const entry: StoredFeatureSettings = { version: owner.settings.version, value: next };
  useEntries.setState((s) => ({ entries: { ...s.entries, [owner.id]: entry } }));
  scheduleSave();
  return next;
}

/** Notified on every change of any feature's settings. Returns an unsubscribe function. */
export function subscribeFeatureSettings<S>(
  owner: FeatureSettingsOwner<S>,
  listener: (value: S) => void,
): () => void {
  return useEntries.subscribe((s, prev) => {
    if (s.entries[owner.id] !== prev.entries[owner.id]) listener(getFeatureSettings(owner));
  });
}

/** Main window only. `const [s, update] = useFeatureSettings(myFeature)`. */
export function useFeatureSettings<S>(
  owner: FeatureSettingsOwner<S>,
): [S, (patch: SettingsPatch<S>) => S] {
  const raw = useEntries((s) => s.entries[owner.id]);
  const value = useMemo(() => resolveFeatureSettings(owner.settings, raw), [owner.settings, raw]);
  return [value, (patch) => updateFeatureSettings(owner, patch)];
}
