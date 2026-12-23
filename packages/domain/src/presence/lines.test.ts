import { describe, expect, it } from 'vitest';
import type { AreaKind, SessionState, ZoneVisit } from '../session';
import { createSession } from '../session';
import { DEFAULT_PRESENCE_FIELDS, type PresencePart } from './fields';
import {
  campaignPresenceText,
  formatLeague,
  orderParts,
  type PresenceCampaign,
  type PresenceInput,
  presenceLine,
  uniqueParts,
} from './lines';

// Synthetic sessions (no real log data needed: input is reducer state).
const zone = (name: string, kind: AreaKind, areaLevel: number | null = 83): ZoneVisit => ({
  name,
  areaId: null,
  areaLevel,
  kind,
  enteredAt: 5_000,
  leftAt: null,
});

function session(over: Partial<SessionState> = {}): SessionState {
  return {
    ...createSession(1_000),
    character: { name: 'Exile', characterClass: 'Witch', level: 92 },
    zone: zone('Strand', 'map'),
    deaths: 2,
    ...over,
  };
}

const FULL = { leagueStyle: 'full', ssf: false } as const;
const line = (parts: PresencePart[], s = session(), league: string | null = 'Standard') =>
  presenceLine(parts, { session: s, league }, FULL);

describe('presenceLine', () => {
  it.each<[string, PresencePart[], string]>([
    ['zone + area level', ['zone', 'areaLevel'], 'Strand · Area level 83'],
    ['zone alone', ['zone'], 'Strand'],
    ['area level alone', ['areaLevel'], 'Area level 83'],
    ['class + level', ['class', 'level'], 'Witch · Level 92'],
    ['level alone', ['level'], 'Level 92'],
    ['name + class + level', ['characterName', 'class', 'level'], 'Exile · Witch · Level 92'],
    ['name alone', ['characterName'], 'Exile'],
    ['league', ['league'], 'Standard'],
    ['deaths', ['deaths'], '2 deaths'],
    ['nothing', [], ''],
  ])('%s', (_name, parts, text) => {
    expect(line(parts)).toBe(text);
  });

  it("keeps the player's order, each part once", () => {
    expect(line(['league', 'level', 'class'])).toBe('Standard · Level 92 · Witch');
    expect(line(['areaLevel', 'zone', 'deaths', 'areaLevel'])).toBe(
      'Area level 83 · Strand · 2 deaths',
    );
  });

  it('a line saved before the order was kept reads in the order it had then', () => {
    // Older versions showed the parts in a fixed order, whatever order they were added in.
    const saved: PresencePart[] = ['deaths', 'league', 'level', 'zone', 'class', 'areaLevel'];
    expect(line(orderParts(saved))).toBe(
      'Strand · Area level 83 · Witch · Level 92 · Standard · 2 deaths',
    );
  });

  it('towns and hideouts show no area level', () => {
    const parts: PresencePart[] = ['zone', 'areaLevel'];
    expect(line(parts, session({ zone: zone("Lioneye's Watch", 'town', 1) }))).toBe(
      "Lioneye's Watch",
    );
    expect(line(parts, session({ zone: zone('Celestial Hideout', 'hideout', 1) }))).toBe(
      'Celestial Hideout',
    );
    expect(line(parts, session({ zone: zone('The Coast', 'other', 2) }))).toBe(
      'The Coast · Area level 2',
    );
    expect(line(parts, session({ zone: zone('The Coast', 'other', null) }))).toBe('The Coast');
    expect(line(['areaLevel'], session({ zone: zone('Hideout', 'hideout', 1) }))).toBe('');
  });

  it('missing data drops its part', () => {
    const all: PresencePart[] = ['zone', 'class', 'level', 'league'];
    expect(line(all, session({ zone: null, character: null }), null)).toBe('');
    const c = { name: 'Exile', characterClass: null, level: 3 };
    expect(line(['class', 'level', 'league'], session({ character: c }))).toBe(
      'Level 3 · Standard',
    );
  });

  it('singular death', () => {
    expect(line(['deaths'], session({ deaths: 1 }))).toBe('1 death');
  });

  it('league style and SSF', () => {
    const input = { session: session(), league: 'Hardcore Covens' };
    expect(presenceLine(['league'], input, { leagueStyle: 'mode', ssf: true })).toBe('HC SSF');
    expect(presenceLine(['league'], input, { leagueStyle: 'short', ssf: false })).toBe('Covens HC');
  });
});

describe('the campaign part', () => {
  const input = (campaign: PresenceInput['campaign']) => ({
    session: session(),
    league: null,
    campaign,
  });

  const run = (act: number, vsBestMs: number | null): PresenceCampaign => ({
    status: 'live',
    category: 'SC',
    act,
    vsBestMs,
    clockStartMs: null,
    timeMs: null,
    bestMs: null,
  });

  it('reads the act and the gap to the best run, with a real minus sign', () => {
    const at = (act: number, vsBestMs: number | null) =>
      presenceLine(['campaign'], input(run(act, vsBestMs)), FULL);
    expect(at(7, -246_000)).toBe('Act 7 · −4:06 vs best');
    expect(at(5, 66_900)).toBe('Act 5 · +1:06 vs best');
    expect(at(10, 3_723_000)).toBe('Act 10 · +1:02:03 vs best');
    expect(at(2, 400)).toBe('Act 2 · 0:00 vs best');
    expect(at(1, null)).toBe('Act 1');
  });

  it('drops out of the line without a timed run', () => {
    expect(presenceLine(['zone', 'campaign'], input(null), FULL)).toBe('Strand');
    const ended = { ...run(6, null), status: 'died' as const };
    expect(presenceLine(['zone', 'campaign'], input(ended), FULL)).toBe('Strand');
    expect(presenceLine(['campaign'], { session: session(), league: null }, FULL)).toBe('');
    expect(campaignPresenceText(undefined)).toBe('');
  });

  it('is in no line by default', () => {
    const { details, state } = DEFAULT_PRESENCE_FIELDS;
    expect([...details, ...state]).not.toContain('campaign');
  });
});

describe('orderParts and uniqueParts', () => {
  const parts = ['league', 'zone', 'league', 'nope'] as PresencePart[];

  it('orderParts: the default order, each once, unknown dropped', () => {
    expect(orderParts(parts)).toEqual(['zone', 'league']);
  });

  it('uniqueParts: the order given, each once, unknown dropped', () => {
    expect(uniqueParts(parts)).toEqual(['league', 'zone']);
  });
});

describe('formatLeague', () => {
  it.each<[string, boolean, string, string, string]>([
    // league id, ssf, full, short, mode
    ['Covens', false, 'Covens', 'Covens', 'SC'],
    ['Hardcore Covens', false, 'Hardcore Covens', 'Covens HC', 'HC'],
    ['Covens', true, 'SSF Covens', 'Covens SSF', 'SSF'],
    ['Hardcore Covens', true, 'SSF Hardcore Covens', 'Covens HC SSF', 'HC SSF'],
    ['HC Ruthless Covens', false, 'HC Ruthless Covens', 'Ruthless Covens HC', 'Ruthless HC'],
    ['Ruthless Covens', false, 'Ruthless Covens', 'Ruthless Covens', 'Ruthless'],
    ['Standard', false, 'Standard', 'Standard', 'SC'],
    ['Hardcore', false, 'Hardcore', 'Standard HC', 'HC'],
    ['Hardcore Ruthless', false, 'Hardcore Ruthless', 'Ruthless HC', 'Ruthless HC'],
    ['HC Forbidden Rites', true, 'SSF HC Forbidden Rites', 'Forbidden Rites HC SSF', 'HC SSF'],
  ])('%s (ssf %s)', (league, ssf, full, short, mode) => {
    expect(formatLeague(league, 'full', ssf)).toBe(full);
    expect(formatLeague(league, 'short', ssf)).toBe(short);
    expect(formatLeague(league, 'mode', ssf)).toBe(mode);
  });
});
