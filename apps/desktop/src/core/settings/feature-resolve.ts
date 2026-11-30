import type { ZodType } from 'zod';
import { parseWithDefaults } from './repair';

/** How a feature declares its settings: validation, defaults and how to upgrade older data. */
export interface FeatureSettingsDefinition<S> {
  schema: ZodType<S>;
  defaults: S;
  /** Integer. Bump when the shape changes incompatibly and handle the old shape in `migrate`. */
  version: number;
  /**
   * Turns data stored by an older `version` into the current shape (validated afterwards;
   * invalid fields fall back to defaults). Without it, older data is replaced by defaults.
   * Additive fields need no bump: missing ones get their default.
   */
  migrate?(old: unknown, fromVersion: number): unknown;
}

/** What one feature's settings look like on disk under `features.<id>` in settings.json. */
export interface StoredFeatureSettings {
  version: number;
  value: unknown;
}

function isStored(raw: unknown): raw is StoredFeatureSettings {
  if (typeof raw !== 'object' || raw === null || !('version' in raw) || !('value' in raw)) {
    return false;
  }
  return Number.isInteger(raw.version);
}

/**
 * Disk entry → valid current settings. Never throws. Missing/corrupt → defaults; older version →
 * `migrate(value, fromVersion)` first (a throwing migration → defaults); newer version (app
 * downgrade) → parsed as-is so matching fields survive; invalid fields reset to their default.
 */
export function resolveFeatureSettings<S>(def: FeatureSettingsDefinition<S>, raw: unknown): S {
  if (!isStored(raw)) return def.defaults;
  let value = raw.value;
  if (raw.version < def.version) {
    if (!def.migrate) return def.defaults;
    try {
      value = def.migrate(value, raw.version);
    } catch (e) {
      console.error('feature settings migration failed, using defaults', e);
      return def.defaults;
    }
  }
  return parseWithDefaults(def.schema, def.defaults, value);
}

/** Shallow-merges an object patch, or applies an updater function. */
export function applySettingsPatch<S>(prev: S, patch: SettingsPatch<S>): S {
  if (typeof patch === 'function') return (patch as (p: S) => S)(prev);
  const isObj = (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v);
  return isObj(prev) && isObj(patch) ? { ...prev, ...patch } : (patch as S);
}

export type SettingsPatch<S> = Partial<S> | ((prev: S) => S);
