import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { discordPresenceSettings } from './settings';

describe('discord presence settings', () => {
  it('a stored `show` from before league style and SSF keeps its toggles and gets the new defaults', () => {
    const show = {
      zone: false,
      areaLevel: true,
      character: true,
      characterName: true,
      league: true,
      deaths: true,
      timer: 'session',
    };
    const raw = { version: 1, value: { enabled: true, clientId: '', show } };
    expect(resolveFeatureSettings(discordPresenceSettings, raw).show).toEqual({
      ...show,
      leagueStyle: 'full',
      ssf: false,
      websiteButton: true,
    });
  });

  it('stored settings from before "show without the game" keep their values and get it off', () => {
    const show = { ...discordPresenceSettings.defaults.show, deaths: true };
    const raw = { version: 1, value: { enabled: true, clientId: '123456789012345678', show } };
    const s = resolveFeatureSettings(discordPresenceSettings, raw);
    expect(s.showWithoutGame).toBe(false);
    expect(s.application).toBe('uberexile');
    expect(s.clientId).toBe('123456789012345678');
    expect(s.show.deaths).toBe(true);
  });

  it('an unknown application name falls back to UberExile and keeps the rest', () => {
    const value = { ...discordPresenceSettings.defaults, application: 'gone', enabled: false };
    const s = resolveFeatureSettings(discordPresenceSettings, { version: 1, value });
    expect(s.application).toBe('uberexile');
    expect(s.enabled).toBe(false);
  });

  it('an invalid league style falls back without touching the rest', () => {
    const show = { ...discordPresenceSettings.defaults.show, deaths: true, leagueStyle: 'tiny' };
    const raw = { version: 1, value: { enabled: false, clientId: '', show } };
    const s = resolveFeatureSettings(discordPresenceSettings, raw);
    expect(s.enabled).toBe(false);
    expect(s.show.deaths).toBe(true);
    expect(s.show.leagueStyle).toBe('full');
  });
});
