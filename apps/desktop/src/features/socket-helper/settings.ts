import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.socket-helper`: the last page input (the quick-view reuses it) and
// the items pasted on the page lately, each with the colours last wanted for it.

const colours = z.object({
  red: z.number().int().min(0).max(6),
  green: z.number().int().min(0).max(6),
  blue: z.number().int().min(0).max(6),
});

const input = z.object({
  requirements: z.object({
    str: z.number().int().min(0).max(999),
    dex: z.number().int().min(0).max(999),
    int: z.number().int().min(0).max(999),
  }),
  socketCount: z.number().int().min(1).max(6),
  desired: colours,
});

export const MAX_RECENT = 6;

const recentItem = z.object({ id: z.string(), name: z.string().max(80), input });
export type RecentItem = z.infer<typeof recentItem>;

const schema = z.object({
  lastInput: input,
  /** Newest first. Added later: older settings start with none. */
  recent: z.array(recentItem).max(MAX_RECENT),
});
export type SocketSettings = z.infer<typeof schema>;

export const DEFAULT_SOCKET_SETTINGS: SocketSettings = {
  lastInput: {
    requirements: { str: 100, dex: 0, int: 0 },
    socketCount: 6,
    desired: { red: 0, green: 0, blue: 1 },
  },
  recent: [],
};

export const socketSettings: FeatureSettingsDefinition<SocketSettings> = {
  schema,
  defaults: DEFAULT_SOCKET_SETTINGS,
  version: 1,
};

export const socketSettingsOwner = { id: ID, settings: socketSettings };
