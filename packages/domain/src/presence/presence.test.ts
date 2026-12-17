import { describe, expect, it } from 'vitest';
import type { AreaKind, SessionState, ZoneVisit } from '../session';
import { createSession } from '../session';
import {
  buildIdlePresence,
  buildPresence,
  DEFAULT_PRESENCE_FIELDS,
  fitPresenceText,
  formatLeague,
  PRESENCE_TEXT_MAX,
  type PresenceApp,
  type PresenceFields,
} from './presence';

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

const SITE = { label: 'Visit website', url: 'https://example.com' };
const APP: PresenceApp = { hoverText: 'github.com/example/app', button: SITE };

const build = (
  s: SessionState,
  f: Partial<PresenceFields> = {},
  league: string | null = 'Standard',
) => buildPresence({ session: s, league }, { ...DEFAULT_PRESENCE_FIELDS, ...f }, 'poe1', APP);

describe('buildPresence', () => {
  it('defaults: zone + level, class + level · league, zone timer, no name', () => {
    expect(build(session())).toEqual({
      details: 'Strand (Lvl 83)',
      state: 'Witch Lv 92 · Standard',
      startMs: 5_000,
      largeImageKey: 'poe_logo',
      largeText: 'Path of Exile',
      smallImageKey: 'logo',
      smallText: 'github.com/example/app',
      buttons: [SITE],
    });
  });

  it('drops app hover text Discord would reject', () => {
    const p = buildPresence({ session: session(), league: null }, DEFAULT_PRESENCE_FIELDS, 'poe1', {
      ...APP,
      hoverText: ' ',
    });
    expect(p.smallText).toBeNull();
  });

  it('website button: off by toggle, no button, or a label Discord would reject', () => {
    expect(build(session(), { websiteButton: false }).buttons).toEqual([]);
    const buttonsWith = (button: PresenceApp['button']) =>
      buildPresence({ session: session(), league: null }, DEFAULT_PRESENCE_FIELDS, 'poe1', {
        ...APP,
        button,
      }).buttons;
    expect(buttonsWith(null)).toEqual([]);
    expect(buttonsWith({ ...SITE, label: ' ' })).toEqual([]);
    expect(buttonsWith({ ...SITE, label: 'x'.repeat(33) })).toEqual([]);
    expect(buttonsWith({ ...SITE, label: 'x'.repeat(32) })).toHaveLength(1);
  });

  it.each<[string, Partial<PresenceFields>, string | null, string | null]>([
    ['zone off → game name', { zone: false }, 'Path of Exile', 'Witch Lv 92 · Standard'],
    ['area level off', { areaLevel: false }, 'Strand', 'Witch Lv 92 · Standard'],
    ['character off', { character: false }, 'Strand (Lvl 83)', 'Standard'],
    ['name on', { characterName: true }, 'Strand (Lvl 83)', 'Exile (Witch Lv 92) · Standard'],
    ['name only', { characterName: true, character: false }, 'Strand (Lvl 83)', 'Exile · Standard'],
    ['league off', { league: false }, 'Strand (Lvl 83)', 'Witch Lv 92'],
    ['deaths on', { deaths: true }, 'Strand (Lvl 83)', 'Witch Lv 92 · Standard · 2 deaths'],
    ['everything off', { zone: false, character: false, league: false }, 'Path of Exile', null],
  ])('%s', (_name, fields, details, state) => {
    const p = build(session(), fields);
    expect(p.details).toBe(details);
    expect(p.state).toBe(state);
  });

  it('towns and hideouts show no area level', () => {
    expect(build(session({ zone: zone("Lioneye's Watch", 'town', 1) })).details).toBe(
      "Lioneye's Watch",
    );
    expect(build(session({ zone: zone('Celestial Hideout', 'hideout', 1) })).details).toBe(
      'Celestial Hideout',
    );
    expect(build(session({ zone: zone('The Coast', 'other', 2) })).details).toBe(
      'The Coast (Lvl 2)',
    );
    expect(build(session({ zone: zone('The Coast', 'other', null) })).details).toBe('The Coast');
  });

  it('no zone or character yet', () => {
    const p = build(session({ zone: null, character: null }));
    expect(p.details).toBe('Path of Exile');
    expect(p.state).toBe('Standard');
    expect(p.startMs).toBeNull();
  });

  it('partial character data', () => {
    const c = { name: 'Exile', characterClass: null, level: 3 };
    expect(build(session({ character: c })).state).toBe('Lv 3 · Standard');
  });

  it('singular death, missing league', () => {
    expect(build(session({ deaths: 1 }), { deaths: true }, null).state).toBe(
      'Witch Lv 92 · 1 death',
    );
  });

  it.each<[PresenceFields['timer'], number | null]>([
    ['zone', 5_000],
    ['session', 1_000],
    ['off', null],
  ])('timer %s', (timer, startMs) => {
    expect(build(session(), { timer }).startMs).toBe(startMs);
  });

  it('PoE2 label and art', () => {
    const p = buildPresence(
      { session: session({ zone: null }), league: null },
      DEFAULT_PRESENCE_FIELDS,
      'poe2',
      APP,
    );
    expect(p.details).toBe('Path of Exile 2');
    expect(p.largeText).toBe('Path of Exile 2');
    expect(p.largeImageKey).toBe('poe2_logo');
  });
});

describe('buildIdlePresence', () => {
  it('not in game: app mark large, game name, no timer or corner image', () => {
    expect(buildIdlePresence(DEFAULT_PRESENCE_FIELDS, 'poe2', APP)).toEqual({
      details: 'Not in game',
      state: 'Path of Exile 2',
      startMs: null,
      largeImageKey: 'logo',
      largeText: 'github.com/example/app',
      smallImageKey: null,
      smallText: null,
      buttons: [SITE],
    });
  });

  it('keeps the website toggle', () => {
    const fields = { ...DEFAULT_PRESENCE_FIELDS, websiteButton: false };
    expect(buildIdlePresence(fields, 'poe1', APP).buttons).toEqual([]);
  });
});

describe('fitPresenceText', () => {
  it('drops too-short text and truncates long text', () => {
    expect(fitPresenceText(' ')).toBeNull();
    expect(fitPresenceText('A')).toBeNull();
    expect(fitPresenceText('Ab')).toBe('Ab');
    const long = fitPresenceText('x'.repeat(200));
    expect(long).toHaveLength(PRESENCE_TEXT_MAX);
    expect(long?.endsWith('…')).toBe(true);
  });

  it('never splits an emoji when truncating', () => {
    const fitted = fitPresenceText('😀'.repeat(200)) ?? '';
    expect(Array.from(fitted)).toHaveLength(PRESENCE_TEXT_MAX);
    expect(fitted.startsWith('😀')).toBe(true);
    expect(fitted.at(-2)).toBe('😀'.at(-1));
  });

  it('truncates a very long zone name in details', () => {
    const p = build(session({ zone: zone('Z'.repeat(300), 'other') }));
    expect(p.details).toHaveLength(PRESENCE_TEXT_MAX);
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

  it('is used in the state line', () => {
    const s = session();
    expect(build(s, { leagueStyle: 'mode', ssf: true }, 'Hardcore Covens').state).toBe(
      'Witch Lv 92 · HC SSF',
    );
    expect(build(s, { leagueStyle: 'short' }, 'Hardcore Covens').state).toBe(
      'Witch Lv 92 · Covens HC',
    );
  });
});
