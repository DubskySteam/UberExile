import { z } from 'zod';
import type { GameId } from '../../game';
import type { FetchLike } from '../../net';
import type { PricePoint } from '../types';
import { NINJA_SITES } from './games';
import { fetchNinjaJson, isExchange, NinjaError, type NinjaType, parseNinja } from './ninja';

// poe.ninja daily price history. Both endpoints take the overview entry's `detailsId`
// (checked with curl on 2026-11-26). Only the fields we use; unknown fields pass through.

/** `/exchange/current/details`: one history per trading pair, newest day first. */
const exchangeDetailsSchema = z.object({
  pairs: z.array(
    z.object({
      id: z.string(),
      history: z.array(
        z.object({
          timestamp: z.string(),
          rate: z.number().nullable().optional(),
        }),
      ),
    }),
  ),
});

/** `/stash/current/item/details`: `history` oldest day first, `value` in chaos. */
const stashDetailsSchema = z.object({
  history: z.array(
    z.object({
      daysAgo: z.number(),
      value: z.number().nullable().optional(),
    }),
  ),
});

/** Price history API URL, or null when poe.ninja has no data for the game. */
export function ninjaHistoryUrl(
  game: GameId,
  league: string,
  type: NinjaType,
  detailsId: string,
): string | null {
  const site = NINJA_SITES[game];
  if (!site) return null;
  const path = isExchange(type) ? 'exchange/current/details' : 'stash/current/item/details';
  return `${site.apiBase}/${path}?league=${encodeURIComponent(league)}&type=${type}&id=${encodeURIComponent(detailsId)}`;
}

const byDate = (a: PricePoint, b: PricePoint) => a.date.localeCompare(b.date);

/** Chaos price per day from an exchange details response (the `chaos` pair's rate). */
export function parseExchangeHistory(raw: unknown): PricePoint[] {
  const data = parseNinja(exchangeDetailsSchema, raw, 'exchange details');
  const chaos = data.pairs.find((p) => p.id === 'chaos');
  if (!chaos) return [];
  return chaos.history
    .filter((h) => typeof h.rate === 'number' && h.rate > 0)
    .map((h) => ({ date: h.timestamp.slice(0, 10), chaos: h.rate as number }))
    .sort(byDate);
}

/** Chaos price per day from a stash details response; `daysAgo` counts back from `today` (UTC). */
export function parseStashHistory(raw: unknown, today: Date): PricePoint[] {
  const data = parseNinja(stashDetailsSchema, raw, 'item details');
  return data.history
    .filter((h) => typeof h.value === 'number' && h.value > 0)
    .map((h) => {
      const day = new Date(today);
      day.setUTCDate(day.getUTCDate() - h.daysAgo);
      return { date: day.toISOString().slice(0, 10), chaos: h.value as number };
    })
    .sort(byDate);
}

/** Daily chaos prices for one entry, oldest first. Throws `NinjaError` for every failure. */
export async function fetchNinjaHistory(
  fetch: FetchLike,
  game: GameId,
  league: string,
  type: NinjaType,
  detailsId: string,
  now: () => Date = () => new Date(),
): Promise<PricePoint[]> {
  const url = ninjaHistoryUrl(game, league, type, detailsId);
  if (!url)
    throw new NinjaError('unsupported-game', `poe.ninja history for ${game} is not supported yet`);
  const raw = await fetchNinjaJson(fetch, url);
  return isExchange(type) ? parseExchangeHistory(raw) : parseStashHistory(raw, now());
}
