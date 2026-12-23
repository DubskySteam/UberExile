// Campaign Splits for the showcase: two finished runs and one in act 7, as on the page's design.
// Made up in place; nobody's real runs.
import { SOFTCORE_TRADE, type SplitRun } from '@uberexile/domain/splits';
import type { LeagueSplits } from '@/features/campaign-splits/runs-store';
import { SHOWCASE_MS } from './scenarios';

const DAY = 24 * 60 * 60_000;
/** When the replayed session enters its first zone (`showcaseLog`). */
const FIRST_ZONE_MS = 60_500;

/** `1:02:03` or `20:31` → ms. */
const t = (clock: string) =>
  clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0) * 1000;

const BEST = [
  '22:10',
  '51:40',
  '1:29:20',
  '2:01:55',
  '2:36:30',
  '3:09:15',
  '3:47:40',
  '4:31:05',
  '5:16:50',
  '5:58:30',
];
const FIRST = [...BEST.slice(0, 9).map((s, i) => t(s) + (i + 1) * t('4:00')), t('6:41:12')];
const LIVE = ['20:31', '48:02', '1:23:47', '1:54:10', '2:35:24', '3:05:09'].map(t);

function finished(
  startedAt: number,
  character: string,
  cls: string,
  level: number,
  splits: number[],
): SplitRun {
  const total = splits.at(-1) ?? 0;
  return {
    startedAt,
    seed: startedAt % 100_000,
    character,
    characterClass: cls,
    level,
    splits,
    deaths: [1, 0, 2, 1, 1, 0, 3, 1, 0, 2],
    activeMs: total,
    finishedAt: startedAt + total + 2 * 60 * 60_000,
    category: SOFTCORE_TRADE,
    diedAt: null,
  };
}

/**
 * The live run reads 3:12:47 when the site shot is taken: the replayed session from its first zone
 * (the clock stands from the load until then) and the settle time after it come on top of the seed.
 */
export function campaignRuns(now: number): LeagueSplits[] {
  return [
    {
      game: 'poe1',
      league: 'Standard',
      state: {
        runs: [
          finished(now - 9 * DAY, 'StrandWalker', 'Champion', 66, FIRST),
          finished(now - 4 * DAY, 'ArrowOfDawn', 'Deadeye', 68, BEST.map(t)),
        ],
        live: {
          startedAt: now - 2 * DAY,
          seed: 31_337,
          character: 'QuickQuiver',
          characterClass: 'Deadeye',
          level: 54,
          splits: LIVE,
          deaths: [0, 0, 1, 0, 2, 0, 0, 0, 0, 0],
          activeMs: t('3:12:47') - (SHOWCASE_MS - FIRST_ZONE_MS) - 15_000,
          finishedAt: null,
          category: SOFTCORE_TRADE,
          diedAt: null,
        },
        lastAt: now,
        category: SOFTCORE_TRADE,
        armed: true,
        held: false,
        paused: false,
        areaAt: null,
      },
    },
  ];
}
