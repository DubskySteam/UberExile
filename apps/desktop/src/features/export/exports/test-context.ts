// Synthetic data for the export tests: made up in place, no real names.
import {
  createSession,
  EMPTY_MAP_HISTORY,
  type MapHistory,
  type MapHistoryRun,
} from '@uberexile/domain/session';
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

export function context(over: Partial<ExportContext> = {}): ExportContext {
  return {
    game: 'poe1',
    league: 'Settlers',
    now: NOW,
    trades: [],
    mapHistory: EMPTY_MAP_HISTORY,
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
    hotkeys: [
      {
        title: 'Item Inspector',
        commands: false,
        keys: [{ action: 'Price check', key: 'Ctrl+D' }],
      },
      { title: 'Chat commands', commands: true, keys: [{ action: '/hideout', key: 'F5' }] },
    ],
  });
