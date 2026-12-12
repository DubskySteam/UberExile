import type { GameId } from '../game';

// In-game search box regex helpers. The syntax rules come from community tools and testing;
// the PoE2 character limit isn't confirmed in game yet.

/**
 * Max characters the in-game search box accepts (quotes count).
 * PoE1: 250, checked in game on 2026-11-21. PoE2: 250 since patch 0.5.0, whose notes raised
 * "the maximum character limit of search textboxes" from 48 to 250 (not checked in game yet).
 */
export const SEARCH_MAX_LENGTH: Record<GameId, number> = { poe1: 250, poe2: 250 };

export interface SearchTerm {
  /**
   * Raw regex fragment, without surrounding quotes. Must not contain `"` (throws).
   * A leading `!` is read by the game as negation; use `negate` instead.
   */
  pattern: string;
  negate?: boolean;
  /** Always wrap in quotes (default: only when the pattern has spaces or `|`). */
  quote?: boolean;
}

export interface BuiltSearch {
  query: string;
  length: number;
  fits: boolean;
}

/** Regex specials that must be backslash-escaped to match literally. */
const REGEX_SPECIALS = /[\\.*+?()[\]{}^$|]/g;

/**
 * Turns literal item text into a pattern that matches it literally.
 * A `"` cannot be escaped in the search box (doc row 12), so it becomes `.` (any char).
 */
export function escapeTerm(text: string): string {
  return text.replace(REGEX_SPECIALS, '\\$&').replace(/"/g, '.');
}

/** Joins alternatives into one OR pattern (`a|b|c`), dropping empty and duplicate ones. */
export function anyOf(patterns: readonly string[]): string {
  return [...new Set(patterns.map((p) => p.trim()).filter((p) => p.length > 0))].join('|');
}

function formatTerm(term: SearchTerm): string {
  const prefix = term.negate ? '!' : '';
  // Quote when the term has spaces (otherwise it splits into AND terms) or alternation
  // (keeps `"!a|b"` = neither a nor b unambiguous).
  const needsQuotes = term.quote === true || /[\s|]/.test(term.pattern);
  const body = `${prefix}${term.pattern}`;
  return needsQuotes ? `"${body}"` : body;
}

/** Combines terms into one search string (AND = space, OR = | inside a term, NOT = !). */
export function buildSearch(terms: readonly SearchTerm[], game: GameId): BuiltSearch {
  const parts: string[] = [];
  for (const term of terms) {
    const pattern = term.pattern.trim();
    if (pattern.length === 0) continue;
    if (pattern.includes('"')) {
      throw new Error(`Search pattern must not contain '"' (use escapeTerm): ${pattern}`);
    }
    parts.push(formatTerm({ ...term, pattern }));
  }
  const query = parts.join(' ');
  return { query, length: query.length, fits: query.length <= SEARCH_MAX_LENGTH[game] };
}
