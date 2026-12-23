// The two text lines of the presence, built from the parts the player put on each.
import { isHardcoreLeague, isRuthlessLeague, stripHardcorePrefix } from '../market';
import type { SessionState } from '../session';
import { type LeagueStyle, PRESENCE_PARTS, type PresenceFields, type PresencePart } from './fields';

/** A campaign run from Campaign Splits. */
export interface PresenceCampaign {
  /**
   * `live` while timed; a Hardcore run that `died`, until Get ready; a run `finished` in the zone
   * the player is still in.
   */
  status: 'live' | 'died' | 'finished';
  /** `SC`, `HC SSF` and so on. */
  category: string;
  /** The act being played, the one the run died in, or the last. */
  act: number;
  /** Against the best run at the last split; null before the first split or without a best run. */
  vsBestMs: number | null;
  /** Live: when the run's clock would have started had it never stood; null while it stands. */
  clockStartMs: number | null;
  /** Ended: the run's time. */
  timeMs: number | null;
  /** The best run's final time in the category; null without one. */
  bestMs: number | null;
}

export interface PresenceInput {
  session: SessionState;
  league: string | null;
  /** Absent or null: no campaign run is being timed. */
  campaign?: PresenceCampaign | null;
}

/** `4:06`, `1:02:03`. */
export function runClock(ms: number): string {
  const total = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** `−4:06 vs best` (a real minus sign); empty with nothing to race. */
export function vsBestText(ms: number | null): string {
  if (ms === null) return '';
  const sign = ms <= -1000 ? '−' : ms >= 1000 ? '+' : '';
  return `${sign}${runClock(ms)} vs best`;
}

/** The run being timed: `Act 7 · −4:06 vs best`, or `Act 7` with nothing to race. */
export function campaignPresenceText(c: PresenceCampaign | null | undefined): string {
  if (!c || c.status !== 'live') return '';
  return [`Act ${c.act}`, vsBestText(c.vsBestMs)].filter(Boolean).join(' · ');
}

/** Trade league id (+ SSF flag) as shown in the presence. */
export function formatLeague(league: string, style: LeagueStyle, ssf: boolean): string {
  if (style === 'full') return ssf ? `SSF ${league}` : league;
  const tags = [isHardcoreLeague(league) ? 'HC' : '', ssf ? 'SSF' : ''].filter(Boolean);
  if (style === 'mode') {
    const ruthless = isRuthlessLeague(league) ? 'Ruthless' : '';
    return [ruthless, ...tags].filter(Boolean).join(' ') || 'SC';
  }
  // Permanent "Hardcore" has no name left after the prefix: it is Standard's HC twin.
  const name = stripHardcorePrefix(league) || 'Standard';
  return [name, ...tags].join(' ');
}

/**
 * Known parts in the default order, each once. Builds the default lines, and sorts a line saved
 * before lines kept the player's order into the order it was shown in then.
 */
export function orderParts(parts: readonly PresencePart[]): PresencePart[] {
  return PRESENCE_PARTS.filter((p) => parts.includes(p));
}

/** Known parts in the order given, each once (the first time it appears). */
export function uniqueParts(parts: readonly PresencePart[]): PresencePart[] {
  return parts.filter((p, i) => PRESENCE_PARTS.includes(p) && parts.indexOf(p) === i);
}

/** The area level worth showing: none in towns and hideouts. */
function areaLevel(session: SessionState): number | null {
  const z = session.zone;
  if (!z || z.areaLevel === null || z.kind === 'town' || z.kind === 'hideout') return null;
  return z.areaLevel;
}

type Style = Pick<PresenceFields, 'leagueStyle' | 'ssf'>;

/** What each part reads as; empty when there is nothing to show (no zone yet, no character). */
const PART_TEXT: Record<PresencePart, (input: PresenceInput, f: Style) => string> = {
  zone: ({ session }) => session.zone?.name ?? '',
  areaLevel: ({ session }) => {
    const level = areaLevel(session);
    return level === null ? '' : `Area level ${level}`;
  },
  characterName: ({ session }) => session.character?.name ?? '',
  class: ({ session }) => session.character?.characterClass ?? '',
  level: ({ session }) => {
    const level = session.character?.level ?? null;
    return level === null ? '' : `Level ${level}`;
  },
  league: ({ league }, f) => (league ? formatLeague(league, f.leagueStyle, f.ssf) : ''),
  deaths: ({ session: { deaths } }) => `${deaths} ${deaths === 1 ? 'death' : 'deaths'}`,
  campaign: ({ campaign }) => campaignPresenceText(campaign),
};

/**
 * One line: the parts that have something to show, in the player's order, each its own piece,
 * joined by " · " ("Dunes · Area level 83").
 */
export function presenceLine(
  parts: readonly PresencePart[],
  input: PresenceInput,
  f: Style,
): string {
  return uniqueParts(parts)
    .map((p) => PART_TEXT[p](input, f))
    .filter(Boolean)
    .join(' · ');
}
