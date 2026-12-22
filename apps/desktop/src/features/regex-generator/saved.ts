// What the page says about searches: a saved search's one-line summary, which saved search the
// current one is, and the one insight under the string (mods it leaves out or also hits).
import type { MapModSet } from '@uberexile/domain/regex';
import type { TabState } from './query';
import { chainOf } from './selection';
import type { CustomState, MapsState, Preset, VendorState } from './settings';

const SET_NAME: Record<MapModSet, string> = {
  map: 'Maps',
  uber: 'Tier 17 maps',
  waystone: 'Waystones',
  tablet: 'Tablets',
};

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four'];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function mapsSummary(s: MapsState): string {
  const wanted = s.want.length + (s.minQuantity > 0 ? 1 : 0);
  const parts = [
    s.avoid.length > 0 && `${s.avoid.length} avoided`,
    wanted > 0 && `${wanted} wanted`,
  ];
  return parts.filter(Boolean).join(', ') || 'nothing picked';
}

function vendorSummary(s: VendorState): string {
  const chain = chainOf(s.colours);
  const parts = [
    s.links > 0 && `${s.links}-link`,
    chain.length > 0 && `${NUMBER_WORDS[chain.length] ?? chain.length} linked colours`,
    s.movementSpeed > 0 && `${s.movementSpeed}% movement speed`,
    s.gemLevel > 0 && `+${s.gemLevel} gem levels`,
  ];
  return parts.filter(Boolean).join(', ') || 'nothing picked';
}

const customSummary = (s: CustomState) =>
  s.terms.length > 0 ? plural(s.terms.length, 'term') : 'nothing typed';

/** "Maps · 6 avoided, 2 wanted", "Vendor · three linked colours", "Custom · 2 terms". */
export function presetSummary(p: Preset): string {
  if (p.tab === 'maps') return `${SET_NAME[p.state.set]} · ${mapsSummary(p.state)}`;
  if (p.tab === 'vendor') return `Vendor · ${vendorSummary(p.state)}`;
  return `Custom · ${customSummary(p.state)}`;
}

/** The saved search the current one equals, so the page can name it; undefined when unsaved. */
export function matchingPreset(presets: readonly Preset[], active: TabState): Preset | undefined {
  const state = JSON.stringify(active.state);
  return presets.find((p) => p.tab === active.tab && JSON.stringify(p.state) === state);
}

const list = (names: readonly string[]) =>
  names.length === 1
    ? `“${names[0]}”`
    : `“${names[0]}” and ${plural(names.length - 1, 'more', 'more')}`;

/**
 * The insight under a map search: picked mods the string leaves out (no text of their own), then
 * mods it highlights too because they contain a picked mod's text. Names, not ids.
 */
export function mapInsight(
  unmatched: readonly string[],
  alsoMatches: readonly string[],
): string | null {
  const parts: string[] = [];
  if (unmatched.length > 0) {
    parts.push(
      unmatched.length === 1
        ? `${list(unmatched)} has no text of its own, so the string leaves it out.`
        : `${list(unmatched)} have no text of their own, so the string leaves them out.`,
    );
  }
  if (alsoMatches.length > 0) {
    parts.push(
      `The string also highlights ${list(alsoMatches)}: ${
        alsoMatches.length === 1 ? 'its' : 'their'
      } text contains a mod you picked.`,
    );
  }
  return parts.length > 0 ? parts.join(' ') : null;
}
