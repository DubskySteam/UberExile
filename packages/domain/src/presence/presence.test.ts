import { describe, expect, it } from 'vitest';
import type { SessionState, ZoneVisit } from '../session';
import { createSession } from '../session';
import { DEFAULT_PRESENCE_FIELDS, type PresenceFields } from './fields';
import {
  buildIdlePresence,
  buildPresence,
  fitPresenceText,
  PRESENCE_TEXT_MAX,
  type PresenceApp,
} from './presence';

// Synthetic sessions (no real log data needed: input is reducer state).
const strand: ZoneVisit = {
  name: 'Strand',
  areaId: null,
  areaLevel: 83,
  kind: 'map',
  enteredAt: 5_000,
  leftAt: null,
};

function session(over: Partial<SessionState> = {}): SessionState {
  return {
    ...createSession(1_000),
    character: { name: 'Exile', characterClass: 'Witch', level: 92 },
    zone: strand,
    deaths: 2,
    ...over,
  };
}

const SITE = { label: 'Visit website', url: 'https://example.com' };
const APP: PresenceApp = { hoverText: 'UberExile', button: SITE };
const BUILD = { label: 'My build', url: 'https://pobb.in/abc' };

const build = (
  s: SessionState,
  f: Partial<PresenceFields> = {},
  league: string | null = 'Standard',
  app: PresenceApp = APP,
) => buildPresence({ session: s, league }, { ...DEFAULT_PRESENCE_FIELDS, ...f }, 'poe1', app);

describe('buildPresence', () => {
  it('defaults: zone + level, class + level · league, zone timer, no name', () => {
    expect(build(session())).toEqual({
      details: 'Strand · Area level 83',
      state: 'Witch · Level 92 · Standard',
      startMs: 5_000,
      largeImageKey: 'poe_logo',
      largeText: 'Path of Exile',
      smallImageKey: 'logo',
      smallText: 'UberExile',
      buttons: [SITE],
    });
  });

  it('parts go on the line the player put them on', () => {
    const p = build(session(), { details: ['level', 'class'], state: ['deaths', 'zone'] });
    expect(p.details).toBe('Level 92 · Witch');
    expect(p.state).toBe('2 deaths · Strand');
  });

  it('an empty first line shows the game; an empty second line none', () => {
    const p = build(session(), { details: [], state: [] });
    expect(p.details).toBe('Path of Exile');
    expect(p.state).toBeNull();
    expect(build(session({ zone: null })).details).toBe('Path of Exile');
  });

  it('a part on both lines shows on the first only', () => {
    expect(build(session(), { details: ['league'], state: ['league', 'deaths'] }).state).toBe(
      '2 deaths',
    );
  });

  it('truncates a very long line', () => {
    const p = build(session({ zone: { ...strand, name: 'Z'.repeat(300) } }));
    expect(p.details).toHaveLength(PRESENCE_TEXT_MAX);
  });

  it.each<[PresenceFields['timer'], number | null]>([
    ['zone', 5_000],
    ['session', 1_000],
    ['off', null],
  ])('timer %s', (timer, startMs) => {
    expect(build(session(), { timer }).startMs).toBe(startMs);
  });

  it('the app mark large puts the game logo in the corner', () => {
    expect(build(session(), { largeImage: 'app' })).toMatchObject({
      largeImageKey: 'logo',
      largeText: 'UberExile',
      smallImageKey: 'poe_logo',
      smallText: 'Path of Exile',
    });
  });

  it('no corner picture', () => {
    const p = build(session(), { cornerImage: false });
    expect(p.smallImageKey).toBeNull();
    expect(p.smallText).toBeNull();
  });

  it('drops app hover text Discord would reject', () => {
    const app = { ...APP, hoverText: ' ' };
    expect(build(session(), {}, null, app).smallText).toBeNull();
    expect(build(session(), { largeImage: 'app' }, null, app).largeText).toBe('Path of Exile');
  });

  it('buttons: website first, then the own button, each only when valid', () => {
    const ownButton = { enabled: true, site: 'pobb', label: '', url: BUILD.url } as const;
    expect(build(session(), { ownButton }).buttons).toEqual([SITE, BUILD]);
    expect(build(session(), { ownButton, websiteButton: false }).buttons).toEqual([BUILD]);
    expect(build(session(), { websiteButton: false }).buttons).toEqual([]);
    const long = { ...APP, button: { ...SITE, label: 'x'.repeat(33) } };
    expect(build(session(), {}, null, long).buttons).toEqual([]);
    expect(build(session(), {}, null, { ...APP, button: null }).buttons).toEqual([]);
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
      largeText: 'UberExile',
      smallImageKey: null,
      smallText: null,
      buttons: [SITE],
    });
  });

  it('keeps the buttons the player set', () => {
    const fields: PresenceFields = {
      ...DEFAULT_PRESENCE_FIELDS,
      websiteButton: false,
      ownButton: { enabled: true, site: 'pobb', label: '', url: BUILD.url },
    };
    expect(buildIdlePresence(fields, 'poe1', APP).buttons).toEqual([BUILD]);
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
});
