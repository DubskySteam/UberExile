// What every export reads, gathered once by the page, plus the time windows they share.
import type { GameId } from '@uberexile/domain';
import { leaguesWithData, type MapHistory, type SessionState } from '@uberexile/domain/session';
import { entryLeague, type HistoryEntry } from '@uberexile/domain/whisper-trade';
import type { LeagueCampaignRuns } from '@/core/export/main';
import type { ShowOptions } from '../settings';
import { addDays, dateRange, dayStart, parseDay } from './format';

export interface HotkeyGroup {
  title: string;
  /** Chat commands (the Hotkeys page's own list) rather than a tool's actions. */
  commands: boolean;
  keys: { action: string; key: string }[];
}

export interface ExportContext {
  game: GameId;
  /** The selected league of `game`. */
  league: string;
  now: number;
  trades: readonly HistoryEntry[];
  mapHistory: MapHistory;
  /** Timed campaign runs, per game and league. */
  campaignRuns: readonly LeagueCampaignRuns[];
  session: SessionState;
  /** Bound keys, grouped like the Hotkeys page. */
  hotkeys: readonly HotkeyGroup[];
  show: ShowOptions;
}

export type RangeChoice = 'today' | 'session' | '7d' | 'league' | 'custom';

export interface TimeWindow {
  from: number;
  /** Exclusive. */
  to: number;
  label: string;
}

/** First activity in `league`: map runs, play sessions and trades. null without any. */
export function leagueStart(ctx: ExportContext, league: string): number | null {
  const runs = leaguesWithData(ctx.mapHistory, ctx.game).find((l) => l.league === league);
  let first = runs?.firstAt ?? null;
  for (const t of ctx.trades) {
    if (entryLeague(t) !== league || (t.game !== undefined && t.game !== ctx.game)) continue;
    if (first === null || t.finishedAt < first) first = t.finishedAt;
  }
  return first;
}

/** The window a range choice stands for, ending now (custom: whole days, `to` included). */
export function timeWindow(
  ctx: ExportContext,
  choice: RangeChoice,
  custom: { from: string; to: string },
): TimeWindow {
  const end = ctx.now + 1;
  switch (choice) {
    case 'today':
      return { from: dayStart(ctx.now), to: end, label: 'Today' };
    case 'session':
      return { from: ctx.session.startedAt, to: end, label: 'This session' };
    case 'league': {
      const from = leagueStart(ctx, ctx.league) ?? dayStart(ctx.now);
      return { from, to: end, label: `${dateRange(from, end)}` };
    }
    case 'custom': {
      const a = parseDay(custom.from) ?? addDays(ctx.now, -6);
      const b = parseDay(custom.to) ?? dayStart(ctx.now);
      const [from, last] = a <= b ? [a, b] : [b, a];
      const to = addDays(last, 1);
      return { from, to, label: dateRange(from, to) };
    }
    default: {
      const from = addDays(ctx.now, -6);
      return { from, to: end, label: `Last 7 days · ${dateRange(from, end)}` };
    }
  }
}

/** Subtitle part naming the league, unless the player hid it. */
export const leaguePart = (ctx: ExportContext, league = ctx.league): string =>
  ctx.show.league ? league : '';
