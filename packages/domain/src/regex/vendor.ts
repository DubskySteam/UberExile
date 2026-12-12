import type { GameId } from '../game';
import { atLeast } from './numbers';
import { anyOf, type BuiltSearch, buildSearch, type SearchTerm } from './search';

// Vendor search builders. Each builder returns one term; buildVendorSearch ORs them,
// since a vendor search highlights items that match any wish.
// Line formats follow the item clipboard text (`Sockets: R-G-B B`), mod text comes from RePoE.
// Whether the game matches per line, and whether it supports `\w`, hasn't been checked yet.

/** Whether the game's items have linked, coloured sockets (PoE2 items have neither). */
export const HAS_LINKED_SOCKETS: Record<GameId, boolean> = { poe1: true, poe2: false };

function assertSockets(game: GameId): void {
  // Programmer error: the UI must not offer socket builders where sockets have no colours/links.
  if (!HAS_LINKED_SOCKETS[game]) throw new Error(`${game} has no linked coloured sockets`);
}

/**
 * Link patterns as shipped by veiset/poe-vendor-string (poe/src/utils/OutputString.ts), which
 * players use in game. Our own `-.-` reportedly did not work (unclear why). Each also matches
 * longer links (4L contains a 3L).
 */
const LINK_PATTERNS: Record<3 | 4 | 5 | 6, string> = {
  3: '-[rgbw]-',
  4: '-\\w-.-',
  5: '(-\\w){4}',
  6: '(-\\w){5}',
};

/** At least `n` linked sockets (3-6), any colour, on the `Sockets: R-G-B B` line. */
export function linkedSockets(n: number, game: GameId): SearchTerm {
  assertSockets(game);
  if (n !== 3 && n !== 4 && n !== 5 && n !== 6) throw new Error(`linkedSockets: 3..6, got ${n}`);
  return { pattern: LINK_PATTERNS[n] };
}

const SOCKET_COLOURS = /^[rgbw]+$/;

function permutations(letters: string[]): string[][] {
  if (letters.length <= 1) return [letters];
  const out: string[][] = [];
  letters.forEach((l, i) => {
    if (letters.indexOf(l) !== i) return; // skip duplicate letters
    for (const rest of permutations(letters.filter((_, j) => j !== i))) out.push([l, ...rest]);
  });
  return out;
}

/**
 * Sockets of these colours linked next to each other, in any order (e.g. `rgb` for the
 * chromatic recipe): every distinct order joined by `-`. 2-4 sockets of r/g/b/w.
 */
export function linkedColours(colours: string, game: GameId): SearchTerm {
  assertSockets(game);
  const c = colours.toLowerCase();
  if (!SOCKET_COLOURS.test(c) || c.length < 2 || c.length > 4) {
    throw new Error(`linkedColours: 2-4 of r/g/b/w, got "${colours}"`);
  }
  return { pattern: anyOf(permutations([...c]).map((p) => p.join('-'))) };
}

/**
 * `N% increased Movement Speed` with N >= min (1-99). `i\w+ mov` skips
 * "increased Damage with Movement Skills"; it also matches the conditional variants
 * ("... if you haven't been Hit Recently"), minion movement speed and (rare false hit)
 * "increased Movement Skill Mana Cost". PoE2 1.0 items use the same wording (game data export).
 */
export function movementSpeed(min: number, _game: GameId): SearchTerm {
  return { pattern: `${atLeast(min, { digit: '\\d', maxDigits: 2 })}% i\\w+ mov` };
}

/**
 * `+N to Level of ... Gems` (socketed or "all X Skill Gems") with N >= min (1-9). PoE2 1.0
 * items read `+N to Level of all Spell Skills` and the like, which `to le` matches too.
 */
export function gemLevels(min: number, _game: GameId): SearchTerm {
  return { pattern: `\\+${atLeast(min, { maxDigits: 1 })} to le` };
}

/**
 * ORs the builders' terms into one term: highlights items matching any wish. Always quoted,
 * like the community tools' output (an unquoted single term is a suspect for the reported
 * link failure).
 */
export function buildVendorSearch(terms: readonly SearchTerm[], game: GameId): BuiltSearch {
  const pattern = anyOf(terms.map((t) => t.pattern));
  return buildSearch(pattern ? [{ pattern, quote: true }] : [], game);
}
