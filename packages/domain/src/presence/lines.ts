// The two text lines of the presence, built from the parts the player put on each.
import { isHardcoreLeague, isRuthlessLeague, stripHardcorePrefix } from '../market';
import type { SessionState } from '../session';
import { type LeagueStyle, PRESENCE_PARTS, type PresenceFields, type PresencePart } from './fields';

export interface PresenceInput {
  session: SessionState;
  league: string | null;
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
