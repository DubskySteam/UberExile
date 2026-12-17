import type { PresenceFields } from '@uberexile/domain/presence';
import { DEFAULT_PRESENCE_FIELDS } from '@uberexile/domain/presence';
import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

/**
 * Built-in Discord applications; Discord shows the one in use as what the player is "Playing".
 * Each has the art assets `poe_logo`, `poe2_logo` and `logo`. The keys are stored: never rename one.
 * The Advanced `clientId` setting overrides the choice.
 */
export const PRESENCE_APPS = {
  uberexile: { name: 'UberExile', clientId: '1087901895970005114' },
  cuteexile: { name: 'CuteExile', clientId: '1582806081879543808' },
} as const;
export type PresenceAppKey = keyof typeof PRESENCE_APPS;
const APP_KEYS = Object.keys(PRESENCE_APPS) as [PresenceAppKey, ...PresenceAppKey[]];

export const DEFAULT_CLIENT_ID = PRESENCE_APPS.uberexile.clientId;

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
  websiteButton: z.boolean().catch(DEFAULT_PRESENCE_FIELDS.websiteButton),
});

// Persisted under `features.discord-presence`.
const schema = z.object({
  /** On by default; presence only shows while the game runs, unless `showWithoutGame`. */
  enabled: z.boolean(),
  /** Off by default: while the game is closed, show "Not in game" instead of clearing. */
  showWithoutGame: z.boolean(),
  /** Which built-in application (name) to show as; `.catch` covers one that was removed. */
  application: z.enum(APP_KEYS).catch('uberexile'),
  /** Own Discord application id; empty = the `application` picked. */
  clientId: z.string().refine((id) => id === '' || CLIENT_ID_PATTERN.test(id)),
  show: fieldsSchema,
});
export type DiscordPresenceSettings = z.infer<typeof schema>;

export const discordPresenceSettings: FeatureSettingsDefinition<DiscordPresenceSettings> = {
  schema,
  defaults: {
    enabled: true,
    showWithoutGame: false,
    application: 'uberexile',
    clientId: '',
    show: DEFAULT_PRESENCE_FIELDS,
  },
  version: 1,
};

export const discordPresenceOwner = { id: ID, settings: discordPresenceSettings };
