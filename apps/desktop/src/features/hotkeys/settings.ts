import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.hotkeys`. Bindings themselves live in app settings `hotkeys`.

export const MAX_CUSTOM_COMMANDS = 30;

export const commandSchema = z.object({
  /** Stable id; the action id is `hotkeys.cmd.<id>`. */
  id: z.string().regex(/^[a-z0-9]{1,16}$/),
  label: z.string().max(40),
  /** Validated again before every send (domain `customCommand`). */
  command: z.string().max(400),
});
export type CustomCommand = z.infer<typeof commandSchema>;

const schema = z.object({
  /** User-defined single chat commands. */
  commands: z.array(commandSchema).max(MAX_CUSTOM_COMMANDS),
});
export type HotkeysSettings = z.infer<typeof schema>;

export const hotkeysSettings: FeatureSettingsDefinition<HotkeysSettings> = {
  schema,
  defaults: { commands: [] },
  version: 1,
};

export const hotkeysSettingsOwner = { id: ID, settings: hotkeysSettings };
