import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { THEME_IDS } from '@/core/theme';
import { ID } from './id';

// Persisted under `features.export`: the last choices on the Export page. Every field has a
// `.catch`, so one bad value never resets the others. Enum values are stored: append only.

export const EXPORT_IDS = [
  'trade',
  'session',
  'maps',
  'hotkeys',
  'league',
  'campaign-run',
] as const;
export type ExportId = (typeof EXPORT_IDS)[number];

export const IMAGE_SIZES = ['discord', 'square', 'tall'] as const;
export type ImageSize = (typeof IMAGE_SIZES)[number];

/** `YYYY-MM-DD`, or empty when not picked yet. */
const day = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/);

const many = <T extends string>(values: readonly [T, ...T[]], fallback: T[]) =>
  z.array(z.enum(values)).catch(fallback);

const TRADE_SECTIONS = ['totals', 'days', 'top'] as const;
const SESSION_SECTIONS = ['numbers', 'runs', 'trades', 'character'] as const;
const HOTKEY_PARTS = ['tools', 'commands'] as const;
const LEAGUE_SECTIONS = ['totals', 'weeks', 'highlights', 'trades'] as const;
const CAMPAIGN_SECTIONS = ['totals', 'chart', 'swings'] as const;

const schema = z.object({
  pick: z.enum(EXPORT_IDS).catch('trade'),
  size: z.enum(IMAGE_SIZES).catch('discord'),
  /** `app` follows the app theme. */
  theme: z.enum(['app', ...THEME_IDS]).catch('app'),
  show: z
    .object({
      /** Off by default: buyers and sellers are other people. */
      otherNames: z.boolean().catch(false),
      characterNames: z.boolean().catch(true),
      league: z.boolean().catch(true),
    })
    .catch({ otherNames: false, characterNames: true, league: true }),
  trade: z
    .object({
      range: z.enum(['today', 'session', '7d', 'league', 'custom']).catch('7d'),
      from: day.catch(''),
      to: day.catch(''),
      side: z.enum(['sold', 'bought', 'all']).catch('sold'),
      sections: many(TRADE_SECTIONS, [...TRADE_SECTIONS]),
      topBy: z.enum(['price', 'newest']).catch('price'),
    })
    .catch({
      range: '7d',
      from: '',
      to: '',
      side: 'sold',
      sections: [...TRADE_SECTIONS],
      topBy: 'price',
    }),
  session: z
    .object({
      which: z.enum(['current', 'previous', 'pick']).catch('current'),
      /** Start of the picked earlier session (epoch ms). */
      picked: z.number().nullable().catch(null),
      sections: many(SESSION_SECTIONS, [...SESSION_SECTIONS]),
    })
    .catch({ which: 'current', picked: null, sections: [...SESSION_SECTIONS] }),
  maps: z
    .object({
      range: z.enum(['session', '7d', 'league', 'custom']).catch('7d'),
      from: day.catch(''),
      to: day.catch(''),
      chart: z.enum(['days', 'times']).catch('days'),
      list: z.enum(['most', 'fastest', 'deaths']).catch('most'),
    })
    .catch({ range: '7d', from: '', to: '', chart: 'days', list: 'most' }),
  hotkeys: z
    .object({
      include: many(HOTKEY_PARTS, [...HOTKEY_PARTS]),
      layout: z.enum(['tool', 'list']).catch('tool'),
    })
    .catch({ include: [...HOTKEY_PARTS], layout: 'tool' }),
  league: z
    .object({
      which: z.enum(['current', 'last']).catch('current'),
      /** null = all characters. */
      character: z.string().nullable().catch(null),
      sections: many(LEAGUE_SECTIONS, [...LEAGUE_SECTIONS]),
    })
    .catch({ which: 'current', character: null, sections: [...LEAGUE_SECTIONS] }),
  campaign: z
    .object({
      /** Start of the picked finished run (epoch ms); null is the newest. */
      run: z.number().nullable().catch(null),
      /** Against the best run, or against the best segments of every run. */
      compare: z.enum(['best', 'sum']).catch('best'),
      sections: many(CAMPAIGN_SECTIONS, [...CAMPAIGN_SECTIONS]),
    })
    .catch({ run: null, compare: 'best', sections: [...CAMPAIGN_SECTIONS] }),
});

export type ExportSettings = z.infer<typeof schema>;
export type TradeOptions = ExportSettings['trade'];
export type SessionOptions = ExportSettings['session'];
export type MapsOptions = ExportSettings['maps'];
export type HotkeysOptions = ExportSettings['hotkeys'];
export type LeagueOptions = ExportSettings['league'];
export type CampaignOptions = ExportSettings['campaign'];
export type ShowOptions = ExportSettings['show'];

export const exportSettings: FeatureSettingsDefinition<ExportSettings> = {
  schema,
  defaults: schema.parse({}),
  version: 1,
};

export const exportOwner = { id: ID, settings: exportSettings };
