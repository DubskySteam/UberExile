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

/** Known parts in display order, each once. */
export function orderParts(parts: readonly PresencePart[]): PresencePart[] {
  return PRESENCE_PARTS.filter((p) => parts.includes(p));
}

/** The area level worth showing: none in towns and hideouts. */
function areaLevel(session: SessionState): number | null {
  const z = session.zone;
  if (!z || z.areaLevel === null || z.kind === 'town' || z.kind === 'hideout') return null;
  return z.areaLevel;
}

function zoneText(session: SessionState, has: (p: PresencePart) => boolean): string {
  const level = has('areaLevel') ? areaLevel(session) : null;
  const zone = has('zone') ? session.zone : null;
  if (zone) return level !== null ? `${zone.name} (Lvl ${level})` : zone.name;
  return level !== null ? `Area level ${level}` : '';
}

function characterText(session: SessionState, has: (p: PresencePart) => boolean): string {
  const c = session.character;
  if (!c) return '';
  const stats = [
    has('class') ? c.characterClass : null,
    has('level') && c.level !== null ? `Lv ${c.level}` : null,
  ]
    .filter(Boolean)
    .join(' ');
  if (!has('characterName')) return stats;
  return stats ? `${c.name} (${stats})` : c.name;
}

/**
 * One line: the parts that have something to show, joined by " · ". The zone takes its area level
 * in brackets, and the character name its class and level.
 */
export function presenceLine(
  parts: readonly PresencePart[],
  input: PresenceInput,
  f: Pick<PresenceFields, 'leagueStyle' | 'ssf'>,
): string {
  const has = (p: PresencePart) => parts.includes(p);
  const { session, league } = input;
  const deaths = session.deaths;
  return [
    zoneText(session, has),
    characterText(session, has),
    has('league') && league ? formatLeague(league, f.leagueStyle, f.ssf) : '',
    has('deaths') ? `${deaths} ${deaths === 1 ? 'death' : 'deaths'}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
