// The parts of the app's own logic that the website's tools run on. `pnpm gen:site` bundles this
// into apps/site/assets/logic.js, so the site shows what the app would show.
import { formatDelta, formatSplit } from '../apps/desktop/src/features/campaign-splits/format';
import { listRuns, runView } from '../apps/desktop/src/features/campaign-splits/view';
import { formatClock } from '../apps/desktop/src/shared/lib/time';
import { customCommandProblem, invite, kick, tradeWith } from '../packages/domain/src/chat';
import {
  buildIdlePresence,
  buildPresence,
  campaignPresence,
  presenceLine,
} from '../packages/domain/src/presence';
import {
  buildMapSearch,
  type MapSearchOptions,
  POE1_MAP_MODS,
  searchSegments,
} from '../packages/domain/src/regex';
import { compareMethods, costWithin, type SocketColors } from '../packages/domain/src/sockets';
import {
  composeName,
  MARKS,
  nameLength,
  THEMES,
  type Theme,
} from '../packages/domain/src/stash-names';
import { parseTradeWhisper } from '../packages/domain/src/whisper-trade';

export {
  buildIdlePresence,
  buildPresence,
  campaignPresence,
  customCommandProblem,
  formatClock,
  formatDelta,
  formatSplit,
  listRuns,
  nameLength,
  presenceLine,
  runView,
  THEMES as stashThemes,
};

/** Game text of the given map mods, by id. */
export function mapModText(id: string): string {
  return POE1_MAP_MODS.map.find((m) => m.id === id)?.lines[0] ?? id;
}

/** A map search with its coloured parts. */
export function mapSearch(options: Omit<MapSearchOptions, 'set' | 'wantMode'>) {
  const search = buildMapSearch({ set: 'map', wantMode: 'any', ...options }, 'poe1');
  return { ...search, segments: searchSegments(search.query) };
}

/** Every way to colour the item, cheapest first, with what is enough half the time and more often. */
export function socketMethods(
  requirements: { str: number; dex: number; int: number },
  socketCount: number,
  desired: SocketColors,
) {
  return compareMethods({ requirements, socketCount, desired }).map((m) => ({
    ...m,
    half: costWithin(m, 0.5),
    nine: costWithin(m, 0.9),
    most: costWithin(m, 0.99),
  }));
}

/** A stash tab name in one of the themes. */
export function stashName(text: string, theme: Theme): string {
  const mark = (id: string) => MARKS.find((m) => m.id === id) ?? { left: '', right: '' };
  return composeName(text, theme.style, mark(theme.left).left, mark(theme.right).right);
}

export const parseWhisper = (text: string) => parseTradeWhisper(text, 'poe1');

/** The one chat line each trade button sends. */
export const tradeCommands = { invite, trade: tradeWith, kick };
