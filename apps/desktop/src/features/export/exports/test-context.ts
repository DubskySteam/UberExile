// Synthetic data for the export tests: made up in place, no real names.
import {
  createSession,
  EMPTY_MAP_HISTORY,
  type MapHistory,
  type MapHistoryRun,
} from '@uberexile/domain/session';
import { SOFTCORE_TRADE, type SplitRun } from '@uberexile/domain/splits';
import type { HistoryEntry } from '@uberexile/domain/whisper-trade';
import type { ExportContext } from './context';

export const NOW = new Date(2026, 11, 18, 16, 50).getTime();
export const HOUR = 3_600_000;

export const run = (i: number, over: Partial<MapHistoryRun> = {}): MapHistoryRun => ({
  game: 'poe1',
  league: 'Settlers',
  name: i % 2 ? 'Strand Map' : 'Crimson Temple Map',
  areaId: 'MapWorldsStrand',
  areaLevel: 81,
  startedAt: NOW - (10 - i) * HOUR,
  activeMs: 300_000 + i * 20_000,
  deaths: i === 3 ? 1 : 0,
  character: { name: 'SynChar', characterClass: 'Witch', level: 90 + (i % 3) },
  ...over,
});

export const history: MapHistory = {
  runs: Array.from({ length: 8 }, (_, i) => run(i)),
  spans: [
    { game: 'poe1', league: 'Settlers', startedAt: NOW - 30 * HOUR, lastEventAt: NOW - 26 * HOUR },
    { game: 'poe1', league: 'Settlers', startedAt: NOW - 11 * HOUR, lastEventAt: NOW - 2 * HOUR },
  ],
};

const trade = (i: number): HistoryEntry =>
  ({
    id: `t${i}`,
    direction: 'incoming',
    player: 'SynBuyer',
    request: {
      kind: 'item',
      league: 'Settlers',
      item: 'Tabula Rasa <Simple> "Robe"',
      price: { amount: 3 + i, currency: i % 2 ? 'divine' : 'chaos' },
    },
    finishedAt: NOW - i * 20 * HOUR,
    outcome: 'completed',
    game: 'poe1',
  }) as unknown as HistoryEntry;

/** `1:02:03` or `20:31` → ms. */
const t = (clock: string) =>
  clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0) * 1000;

const campaignRun = (n: number, cls: string, level: number, segments: string[]): SplitRun => {
  const splits = segments.map((_, i) => segments.slice(0, i + 1).reduce((a, s) => a + t(s), 0));
  return {
    startedAt: NOW - (10 - n) * 24 * HOUR,
    seed: n,
    character: `Runner${n}`,
    characterClass: cls,
    level,
    splits,
    deaths: [0, 0, 1, 0, 2, 0, 0, 1, 0, 0],
    activeMs: splits.at(-1) ?? 0,
    finishedAt: NOW - (10 - n) * 24 * HOUR + 7 * HOUR,
    category: SOFTCORE_TRADE,
    diedAt: null,
  };
};

/** Three finished runs: the second faster than the first, the third faster still. */
export const CAMPAIGN_RUNS: SplitRun[] = [
  campaignRun(1, 'Champion', 66, [
    '26:10',
    '33:30',
    '41:40',
    '36:35',
    '38:35',
    '36:45',
    '42:25',
    '47:25',
    '49:45',
    '48:22',
  ]),
  campaignRun(2, 'Deadeye', 68, [
    '22:10',
    '29:30',
    '37:40',
    '32:35',
    '34:35',
    '32:45',
    '38:25',
    '43:25',
    '45:45',
    '41:40',
  ]),
  campaignRun(3, 'Deadeye', 69, [
    '20:31',
    '27:31',
    '35:45',
    '30:23',
    '41:14',
    '29:45',
    '40:10',
    '42:05',
    '47:00',
    '36:38',
  ]),
];

export function context(over: Partial<ExportContext> = {}): ExportContext {
  return {
    game: 'poe1',
    league: 'Settlers',
    now: NOW,
    trades: [],
    mapHistory: EMPTY_MAP_HISTORY,
    campaignRuns: [],
    session: createSession(NOW - 2 * HOUR),
    hotkeys: [],
    show: { otherNames: false, characterNames: true, league: true },
    ...over,
  };
}

export const full = () =>
  context({
    trades: Array.from({ length: 6 }, (_, i) => trade(i)),
    mapHistory: history,
    campaignRuns: [
      {
        game: 'poe1',
        league: 'Settlers',
        state: {
          runs: CAMPAIGN_RUNS,
          live: null,
          lastAt: NOW,
          category: SOFTCORE_TRADE,
          armed: false,
          held: false,
          paused: false,
          areaAt: null,
        },
      },
    ],
    hotkeys: [
      {
        title: 'Item Inspector',
        commands: false,
        keys: [{ action: 'Price check', key: 'Ctrl+D' }],
      },
      { title: 'Chat commands', commands: true, keys: [{ action: '/hideout', key: 'F5' }] },
    ],
  });
