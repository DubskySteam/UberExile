import type { GameId } from '@uberexile/domain';
import {
  buildCustomSearch,
  buildMapSearch,
  buildVendorSearch,
  gemLevels,
  HAS_LINKED_SOCKETS,
  linkedColours,
  linkedSockets,
  movementSpeed,
  SEARCH_MAX_LENGTH,
  type SearchTerm,
} from '@uberexile/domain/regex';
import { mapsStateFor } from './map-sets';
import type { CustomState, MapsState, Preset, RegexTab, VendorState } from './settings';

export interface QueryResult {
  query: string;
  length: number;
  max: number;
  fits: boolean;
  /** Selected map mods that could not be put into the query. */
  unmatched: string[];
  /** Unselected map mods the query also hits (they contain a selected mod's text). */
  alsoMatches: string[];
  /** Invalid input (e.g. colours), shown next to the result. */
  error: string | null;
}

export type TabState =
  | { tab: 'maps'; state: MapsState }
  | { tab: 'vendor'; state: VendorState }
  | { tab: 'custom'; state: CustomState };

const COLOURS = /^[rgbw]{2,4}$/i;

function vendorTerms(s: VendorState, game: GameId): { terms: SearchTerm[]; error: string | null } {
  const terms: SearchTerm[] = [];
  let error: string | null = null;
  // Socket fields stay in the shared draft but mean nothing where items have no links.
  const sockets = HAS_LINKED_SOCKETS[game];
  if (sockets && s.links >= 3) terms.push(linkedSockets(s.links, game));
  if (sockets && s.colours) {
    if (COLOURS.test(s.colours)) terms.push(linkedColours(s.colours, game));
    else error = 'Colours: 2-4 letters of R, G, B, W (e.g. RGB).';
  }
  if (s.movementSpeed > 0) terms.push(movementSpeed(s.movementSpeed, game));
  if (s.gemLevel > 0) terms.push(gemLevels(s.gemLevel, game));
  return { terms, error };
}

/**
 * The search string for one tab's state. Pure; used by the page and by preset quick-copy.
 * Never throws: builder errors (unsupported game, out-of-range input) become `error`.
 */
export function buildQuery(input: TabState, game: GameId): QueryResult {
  const max = SEARCH_MAX_LENGTH[game];
  try {
    return buildUnchecked(input, game, max);
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    return { query: '', length: 0, max, fits: true, unmatched: [], alsoMatches: [], error };
  }
}

function buildUnchecked(input: TabState, game: GameId, max: number): QueryResult {
  if (input.tab === 'maps') {
    const s = mapsStateFor(input.state, game);
    const r = buildMapSearch(
      {
        set: s.set,
        avoid: s.avoid,
        want: s.want,
        wantMode: s.wantMode,
        minQuantity: s.minQuantity || undefined,
      },
      game,
    );
    return { ...r, max, error: null };
  }
  if (input.tab === 'vendor') {
    const { terms, error } = vendorTerms(input.state, game);
    return { ...buildVendorSearch(terms, game), max, unmatched: [], alsoMatches: [], error };
  }
  const r = buildCustomSearch(input.state.terms, game);
  const broken = r.issues.filter((i) => i.some((x) => x.level === 'error')).length;
  const error = broken > 0 ? `${broken} term(s) left out because of errors.` : null;
  return { ...r, max, unmatched: [], alsoMatches: [], error };
}

export function presetQuery(p: Preset, game: GameId): QueryResult {
  return buildQuery(p, game);
}

export function toPreset(id: string, name: string, active: TabState): Preset {
  return { id, name, ...active };
}

export function addPreset(list: readonly Preset[], preset: Preset): Preset[] {
  return [...list, preset];
}

export function renamePreset(list: readonly Preset[], id: string, name: string): Preset[] {
  const trimmed = name.trim();
  if (!trimmed) return [...list];
  return list.map((p) => (p.id === id ? { ...p, name: trimmed } : p));
}

export function deletePreset(list: readonly Preset[], id: string): Preset[] {
  return list.filter((p) => p.id !== id);
}

export function tabLabel(tab: RegexTab): string {
  return { maps: 'Maps', vendor: 'Vendor', custom: 'Custom' }[tab];
}
