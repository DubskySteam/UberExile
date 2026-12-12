import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.regex-generator`: the drafts of each tab + named presets.

export const TABS = ['maps', 'vendor', 'custom'] as const;
export type RegexTab = (typeof TABS)[number];

export const mapsStateSchema = z.object({
  /** `map` / `uber`: PoE1 maps; `waystone` / `tablet`: PoE2 waystones and tablets. */
  set: z.enum(['map', 'uber', 'waystone', 'tablet']),
  avoid: z.array(z.string()),
  want: z.array(z.string()),
  wantMode: z.enum(['any', 'all']),
  /** Minimum Item Quantity in percent; 0 = off. */
  minQuantity: z.number().int().min(0).max(999),
});

export const vendorStateSchema = z.object({
  /** 0 = off, else 3-6 linked sockets. */
  links: z.number().int().min(0).max(6),
  /** Linked colours like `rgb`; '' = off. */
  colours: z.string().max(4),
  /** Minimum movement speed in percent; 0 = off. */
  movementSpeed: z.number().int().min(0).max(99),
  /** Minimum `+N to Level of ... Gems`; 0 = off. */
  gemLevel: z.number().int().min(0).max(9),
});

export const customTermSchema = z.object({
  id: z.string(),
  text: z.string().max(200),
  op: z.enum(['and', 'or', 'not']),
  /** true = typed as regex, false = literal text. */
  regex: z.boolean(),
});
export const MAX_CUSTOM_TERMS = 30;
export const customStateSchema = z.object({
  terms: z.array(customTermSchema).max(MAX_CUSTOM_TERMS),
});

export type MapsState = z.infer<typeof mapsStateSchema>;
export type VendorState = z.infer<typeof vendorStateSchema>;
export type CustomState = z.infer<typeof customStateSchema>;
export type CustomTermState = z.infer<typeof customTermSchema>;

export const presetSchema = z.discriminatedUnion('tab', [
  z.object({ id: z.string(), name: z.string(), tab: z.literal('maps'), state: mapsStateSchema }),
  z.object({
    id: z.string(),
    name: z.string(),
    tab: z.literal('vendor'),
    state: vendorStateSchema,
  }),
  z.object({
    id: z.string(),
    name: z.string(),
    tab: z.literal('custom'),
    state: customStateSchema,
  }),
]);
export type Preset = z.infer<typeof presetSchema>;

const schema = z.object({
  tab: z.enum(TABS),
  maps: mapsStateSchema,
  vendor: vendorStateSchema,
  custom: customStateSchema,
  presets: z.array(presetSchema),
});
export type RegexSettings = z.infer<typeof schema>;

export const DEFAULT_REGEX_SETTINGS: RegexSettings = {
  tab: 'maps',
  maps: { set: 'map', avoid: [], want: [], wantMode: 'all', minQuantity: 0 },
  vendor: { links: 0, colours: '', movementSpeed: 0, gemLevel: 0 },
  custom: { terms: [] },
  presets: [],
};

/** v1 → v2: the Custom tab's raw `{ query }` becomes one regex term (drafts and presets). */
export function migrateRegexSettings(old: unknown, fromVersion: number): unknown {
  if (fromVersion !== 1 || typeof old !== 'object' || old === null) return old;
  const toTerms = (state: unknown) => {
    const q = (state as { query?: unknown } | null)?.query;
    const text = typeof q === 'string' ? q.replace(/"/g, '').trim() : '';
    return { terms: text ? [{ id: 'migrated', text, op: 'and', regex: true }] : [] };
  };
  const v = old as Record<string, unknown>;
  const presets = Array.isArray(v.presets)
    ? v.presets.map((p: { tab?: unknown; state?: unknown }) =>
        p?.tab === 'custom' ? { ...p, state: toTerms(p.state) } : p,
      )
    : v.presets;
  return { ...v, custom: toTerms(v.custom), presets };
}

export const regexSettings: FeatureSettingsDefinition<RegexSettings> = {
  schema,
  defaults: DEFAULT_REGEX_SETTINGS,
  version: 2,
  migrate: migrateRegexSettings,
};

/** Owner for `useFeatureSettings` (avoids importing the feature definition from the page). */
export const regexSettingsOwner = { id: ID, settings: regexSettings };
