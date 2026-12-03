// poe.ninja queries, cached 15 min; trade stats, cached for hours.

import { queryOptions, useQuery } from '@tanstack/react-query';
import type { GameId } from '@uberexile/domain';
import {
  chaosRates,
  fetchNinjaHistory,
  fetchNinjaOverview,
  fetchTradeListings,
  fetchTradeStats,
  NinjaError,
  type NinjaType,
  searchTrade,
  TradeError,
} from '@uberexile/domain/market';
import { httpFetch, queryClient } from '@/core/net/main';
import type { RareDeps } from './rare-check';

export const NINJA_STALE_MS = 15 * 60_000;

// Schema / unsupported-game errors won't fix themselves by retrying.
const retryNinja = (count: number, error: Error) =>
  count < 2 &&
  !(error instanceof NinjaError && (error.kind === 'schema' || error.kind === 'unsupported-game'));

/** Reusable options (also for `queryClient.fetchQuery` outside React, e.g. the hotkey flow). */
export function ninjaOverviewQuery(game: GameId, league: string, type: NinjaType) {
  return queryOptions({
    queryKey: ['ninja', 'overview', game, league, type] as const,
    queryFn: () => fetchNinjaOverview(httpFetch, game, league, type),
    staleTime: NINJA_STALE_MS,
    gcTime: 2 * NINJA_STALE_MS,
    retry: retryNinja,
  });
}

export function useNinjaOverview(game: GameId, league: string, type: NinjaType) {
  return useQuery(ninjaOverviewQuery(game, league, type));
}

/** Daily history of one overview entry; one request per entry and 15 min (dashboard only). */
export function ninjaHistoryQuery(
  game: GameId,
  league: string,
  type: NinjaType,
  detailsId: string,
) {
  return queryOptions({
    queryKey: ['ninja', 'history', game, league, type, detailsId] as const,
    queryFn: () => fetchNinjaHistory(httpFetch, game, league, type, detailsId),
    staleTime: NINJA_STALE_MS,
    gcTime: 2 * NINJA_STALE_MS,
    retry: retryNinja,
  });
}

/** Disabled (no request) when the quote has no history reference. */
export function useNinjaHistory(
  game: GameId,
  league: string,
  ref: { type: NinjaType; detailsId: string } | undefined,
) {
  return useQuery({
    ...ninjaHistoryQuery(game, league, ref?.type ?? 'Currency', ref?.detailsId ?? ''),
    enabled: !!ref,
  });
}

/** The stats list (~2 MB) changes with patches only: fetch it once per session, refresh after 6 h. */
export const TRADE_STATS_STALE_MS = 6 * 60 * 60_000;

export function tradeStatsQuery(game: GameId) {
  return queryOptions({
    queryKey: ['trade', 'stats', game] as const,
    queryFn: () => fetchTradeStats(httpFetch, game),
    staleTime: TRADE_STATS_STALE_MS,
    gcTime: Number.POSITIVE_INFINITY,
    retry: (count, error) =>
      count < 1 && !(error instanceof TradeError && error.kind !== 'network'),
  });
}

/** App wiring for rare checks: every request goes through `httpFetch` (rate limiter + UA). */
export const appRareDeps: RareDeps = {
  stats: (game) => queryClient.fetchQuery(tradeStatsQuery(game)),
  chaosRates: async (game, league) => {
    const overview = await queryClient.fetchQuery(ninjaOverviewQuery(game, league, 'Currency'));
    return chaosRates(overview.entries, overview.divineChaos);
  },
  // Searches and fetches are never cached or retried: one request each per user action.
  search: (game, league, query) => searchTrade(httpFetch, game, league, query),
  listings: (game, search) => fetchTradeListings(httpFetch, game, search),
};
