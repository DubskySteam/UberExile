import type { PresenceFields } from '@uberexile/domain/presence';
import { DEFAULT_PRESENCE_FIELDS } from '@uberexile/domain/presence';
import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

/** The "UberExile" Discord application. The Advanced `clientId` setting overrides it. */
export const DEFAULT_CLIENT_ID = '1087901895970005114';

/** Discord application ids are 17-20 digit snowflakes. */
export const CLIENT_ID_PATTERN = /^\d{17,20}$/;

const fieldsSchema: z.ZodType<PresenceFields> = z.object({
  zone: z.boolean(),
  areaLevel: z.boolean(),
  character: z.boolean(),
  characterName: z.boolean(),
  league: z.boolean(),
  // Added after the first release. `.catch` fills them in for stored `show` objects that predate them: settings
  // repair only merges top-level fields, so a strict check would reset all other toggles.
  leagueStyle: z.enum(['full', 'short', 'mode']).catch(DEFAULT_PRESENCE_FIELDS.leagueStyle),
  ssf: z.boolean().catch(DEFAULT_PRESENCE_FIELDS.ssf),
  deaths: z.boolean(),
  timer: z.enum(['zone', 'session', 'off']),
});

// Persisted under `features.discord-presence`.
const schema = z.object({
  /** On by default; presence only shows while the game runs. */
  enabled: z.boolean(),
  /** Own Discord application id; empty = DEFAULT_CLIENT_ID. */
  clientId: z.string().refine((id) => id === '' || CLIENT_ID_PATTERN.test(id)),
  show: fieldsSchema,
});
export type DiscordPresenceSettings = z.infer<typeof schema>;

export const discordPresenceSettings: FeatureSettingsDefinition<DiscordPresenceSettings> = {
  schema,
  defaults: { enabled: true, clientId: '', show: DEFAULT_PRESENCE_FIELDS },
  version: 1,
};

export const discordPresenceOwner = { id: ID, settings: discordPresenceSettings };
