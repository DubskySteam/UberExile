import {
  DEFAULT_PRESENCE_FIELDS,
  orderParts,
  PRESENCE_PARTS,
  type PresenceFields,
  type PresencePart,
} from '@uberexile/domain/presence';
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

const D = DEFAULT_PRESENCE_FIELDS;
const PARTS = PRESENCE_PARTS as [PresencePart, ...PresencePart[]];

// Every field has a `.catch`: settings repair only merges top-level fields, so one bad or missing
// field in a stored `show` must not reset the others.
const fieldsSchema: z.ZodType<PresenceFields> = z.object({
  details: z.array(z.enum(PARTS)).catch(D.details),
  state: z.array(z.enum(PARTS)).catch(D.state),
  leagueStyle: z.enum(['full', 'short', 'mode']).catch(D.leagueStyle),
  ssf: z.boolean().catch(D.ssf),
  timer: z.enum(['zone', 'session', 'off']).catch(D.timer),
  largeImage: z.enum(['game', 'app']).catch(D.largeImage),
  cornerImage: z.boolean().catch(D.cornerImage),
  websiteButton: z.boolean().catch(D.websiteButton),
  ownButton: z
    .object({
      enabled: z.boolean(),
      site: z.enum(['pobb', 'ninja', 'other']),
      label: z.string(),
      url: z.string(),
    })
    .catch(D.ownButton),
  campaignRun: z.boolean().catch(D.campaignRun),
});

/** Version 1 stored on/off flags; version 2 on the parts of each line. */
function linesFromFlags(show: Record<string, unknown>) {
  const on = (key: string, fallback: boolean) =>
    typeof show[key] === 'boolean' ? (show[key] as boolean) : fallback;
  const details: PresencePart[] = on('zone', true)
    ? ['zone', ...(on('areaLevel', true) ? (['areaLevel'] as const) : [])]
    : [];
  const state: PresencePart[] = [
    ...(on('characterName', false) ? (['characterName'] as const) : []),
    ...(on('character', true) ? (['class', 'level'] as const) : []),
    ...(on('league', true) ? (['league'] as const) : []),
    ...(on('deaths', false) ? (['deaths'] as const) : []),
  ];
  return { details, state };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Up to version 2 a line showed its parts in one fixed order, whatever order they were added in;
 * from version 3 it keeps the player's order. Sorting the saved lines once keeps how they read.
 */
function sortedLines(show: Record<string, unknown>) {
  const sorted = (v: unknown) => (Array.isArray(v) ? orderParts(v as PresencePart[]) : v);
  return { ...show, details: sorted(show.details), state: sorted(show.state) };
}

export function migratePresenceSettings(old: unknown, fromVersion: number): unknown {
  if (fromVersion >= 3 || !isRecord(old)) return old;
  const show = isRecord(old.show) ? old.show : {};
  const lines = fromVersion < 2 ? { ...show, ...linesFromFlags(show) } : show;
  return { ...old, show: sortedLines(lines) };
}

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
  version: 3,
  migrate: migratePresenceSettings,
};

export const discordPresenceOwner = { id: ID, settings: discordPresenceSettings };
