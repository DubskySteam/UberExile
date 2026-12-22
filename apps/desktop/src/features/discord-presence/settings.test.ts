import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { discordPresenceSettings } from './settings';

const D = discordPresenceSettings.defaults;
const resolve = (raw: unknown) => resolveFeatureSettings(discordPresenceSettings, raw);

describe('discord presence settings', () => {
  it('version 1 flags become the parts of each line, keeping the other choices', () => {
    const show = {
      zone: true,
      areaLevel: false,
      character: true,
      characterName: true,
      league: false,
      deaths: true,
      leagueStyle: 'short',
      ssf: true,
      timer: 'session',
      websiteButton: false,
    };
    const raw = { version: 1, value: { enabled: false, clientId: '', show } };
    const s = resolve(raw);
    expect(s.enabled).toBe(false);
    expect(s.show).toEqual({
      ...D.show,
      details: ['zone'],
      state: ['characterName', 'class', 'level', 'deaths'],
      leagueStyle: 'short',
      ssf: true,
      timer: 'session',
      websiteButton: false,
    });
  });

  it('version 1 defaults come out as the version 2 defaults', () => {
    const show = {
      zone: true,
      areaLevel: true,
      character: true,
      characterName: false,
      league: true,
      deaths: false,
      timer: 'zone',
    };
    const s = resolve({ version: 1, value: { enabled: true, clientId: '', show } });
    expect(s).toEqual(D);
  });

  it('version 1 with the zone off has an empty first line', () => {
    const show = { zone: false, areaLevel: true, character: false, league: true, timer: 'off' };
    const s = resolve({ version: 1, value: { enabled: true, clientId: '', show } });
    expect(s.show.details).toEqual([]);
    expect(s.show.state).toEqual(['league']);
  });

  it('version 1 without "show without the game" or the application gets them off and UberExile', () => {
    const raw = { version: 1, value: { enabled: true, clientId: '123456789012345678', show: {} } };
    const s = resolve(raw);
    expect(s.showWithoutGame).toBe(false);
    expect(s.application).toBe('uberexile');
    expect(s.clientId).toBe('123456789012345678');
    expect(s.show).toEqual(D.show);
  });

  it('an unknown application name falls back to UberExile and keeps the rest', () => {
    const s = resolve({ version: 2, value: { ...D, application: 'gone', enabled: false } });
    expect(s.application).toBe('uberexile');
    expect(s.enabled).toBe(false);
  });

  it('one bad field in `show` falls back without touching the rest', () => {
    const show = {
      ...D.show,
      state: ['deaths'],
      leagueStyle: 'tiny',
      details: ['zone', 'nope'],
      ownButton: { enabled: true },
    };
    const s = resolve({ version: 3, value: { ...D, show } });
    expect(s.show.state).toEqual(['deaths']);
    expect(s.show.leagueStyle).toBe('full');
    expect(s.show.details).toEqual(D.show.details);
    expect(s.show.ownButton).toEqual(D.show.ownButton);
  });

  it('keeps the own button', () => {
    const ownButton = { enabled: true, site: 'ninja', label: 'Me', url: 'https://poe.ninja/x' };
    const s = resolve({ version: 2, value: { ...D, show: { ...D.show, ownButton } } });
    expect(s.show.ownButton).toEqual(ownButton);
  });

  it('version 2 lines are sorted once into the order they were shown in', () => {
    const show = { ...D.show, details: ['areaLevel', 'zone'], state: ['league', 'level', 'class'] };
    const s = resolve({ version: 2, value: { ...D, show } });
    expect(s.show.details).toEqual(['zone', 'areaLevel']);
    expect(s.show.state).toEqual(['class', 'level', 'league']);
  });

  it("version 3 lines keep the player's order", () => {
    const show = { ...D.show, details: ['areaLevel', 'zone'], state: ['league', 'class'] };
    const s = resolve({ version: 3, value: { ...D, show } });
    expect(s.show.details).toEqual(['areaLevel', 'zone']);
    expect(s.show.state).toEqual(['league', 'class']);
  });
});
