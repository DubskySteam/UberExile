import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { addPreset, buildQuery, deletePreset, presetQuery, renamePreset } from './query';
import { DEFAULT_REGEX_SETTINGS, type Preset, regexSettings } from './settings';

const maps = DEFAULT_REGEX_SETTINGS.maps;
const vendor = DEFAULT_REGEX_SETTINGS.vendor;

describe('buildQuery', () => {
  it('is empty and fits for default state', () => {
    for (const tab of ['maps', 'vendor', 'custom'] as const) {
      const r = buildQuery({ tab, state: DEFAULT_REGEX_SETTINGS[tab] } as never, 'poe1');
      expect(r).toMatchObject({ query: '', length: 0, fits: true, max: 250, error: null });
    }
  });

  it('builds map and vendor queries', () => {
    const m = buildQuery(
      { tab: 'maps', state: { ...maps, avoid: ['MapHexproofMapWorlds'], minQuantity: 0 } },
      'poe1',
    );
    expect(m.query).toBe('!hex');
    const v = buildQuery({ tab: 'vendor', state: { ...vendor, links: 4, gemLevel: 1 } }, 'poe1');
    expect(v.query).toBe('"-\\w-.-|\\+[1-9] to le"');
  });

  it('reports invalid colours without throwing', () => {
    const v = buildQuery({ tab: 'vendor', state: { ...vendor, colours: 'rx' } }, 'poe1');
    expect(v.error).toMatch(/Colours/);
    expect(v.query).toBe('');
  });

  it('builds PoE2 waystone queries with the PoE2 limit', () => {
    const w = buildQuery(
      { tab: 'maps', state: { ...maps, set: 'waystone', avoid: ['MapPlayerMaximumResists'] } },
      'poe2',
    );
    expect(w).toMatchObject({ query: '"!m p"', max: 250, error: null });
    const t = buildQuery(
      { tab: 'maps', state: { ...maps, set: 'tablet', want: ['MapAdditionalShrine'] } },
      'poe2',
    );
    expect(t).toMatchObject({ error: null, unmatched: [] });
    expect(t.query).not.toBe('');
  });

  it('starts PoE1 map selections over on waystones and ignores what PoE2 lacks', () => {
    const fromPoe1 = { ...maps, avoid: ['MapHexproofMapWorlds'], minQuantity: 70 };
    expect(buildQuery({ tab: 'maps', state: fromPoe1 }, 'poe2')).toMatchObject({
      query: '',
      error: null,
    });
    const sockets = { ...vendor, links: 4, colours: 'rgb', movementSpeed: 25 };
    const v = buildQuery({ tab: 'vendor', state: sockets }, 'poe2');
    // Movement speed only: the links and colours are dropped.
    expect(v).toMatchObject({ query: '"([3-9]\\d|2[5-9])% i\\w+ mov"', error: null });
    const w = buildQuery(
      { tab: 'maps', state: { ...maps, set: 'waystone', minQuantity: 70 } },
      'poe2',
    );
    expect(w).toMatchObject({ query: '', error: null });
  });

  it('builds custom terms, flags them above the limit and counts broken terms', () => {
    const term = (text: string, regex = false) => ({ id: text, text, op: 'and' as const, regex });
    const long = buildQuery(
      { tab: 'custom', state: { terms: [term('a'.repeat(199)), term('b'.repeat(60))] } },
      'poe1',
    );
    expect(long).toMatchObject({ fits: false, error: null });
    const broken = buildQuery(
      { tab: 'custom', state: { terms: [term('ok'), term('(x', true)] } },
      'poe1',
    );
    expect(broken).toMatchObject({ query: 'ok', error: '1 term(s) left out because of errors.' });
  });

  it('passes unmatched and also-matched map mods through', () => {
    const r = buildQuery(
      { tab: 'maps', state: { ...maps, want: ['MapMonsterLifeMapWorlds', 'nope'] } },
      'poe1',
    );
    expect(r.unmatched).toEqual(['nope']);
    expect(r.alsoMatches).toEqual(['MapMonsterCannotBeStunnedMapWorlds']);
  });
});

describe('presets', () => {
  const p = (id: string, name = id): Preset => ({
    id,
    name,
    tab: 'vendor',
    state: { ...vendor, links: 3 },
  });

  it('adds, renames (ignoring blank names) and deletes', () => {
    let list = addPreset([], p('a'));
    list = addPreset(list, p('b'));
    list = renamePreset(list, 'a', '  Chromatic  ');
    expect(list.map((x) => x.name)).toEqual(['Chromatic', 'b']);
    expect(renamePreset(list, 'a', '   ')[0]?.name).toBe('Chromatic');
    expect(deletePreset(list, 'a').map((x) => x.id)).toEqual(['b']);
  });

  it('quick-copies the preset query', () => {
    expect(presetQuery(p('a'), 'poe1').query).toBe('"-[rgbw]-"');
  });

  it('round-trips through the persisted settings schema (survives restart)', () => {
    const saved = { ...DEFAULT_REGEX_SETTINGS, tab: 'vendor' as const, presets: [p('a', 'Links')] };
    const json = JSON.parse(JSON.stringify({ version: 2, value: saved }));
    expect(resolveFeatureSettings(regexSettings, json)).toEqual(saved);
  });

  it('drops invalid stored data to defaults', () => {
    const r = resolveFeatureSettings(regexSettings, { version: 2, value: { tab: 'nope' } });
    expect(r.tab).toBe('maps');
  });
});

describe('settings migration v1 → v2', () => {
  it('turns the old raw custom string into one regex term, also in presets', () => {
    const v1 = {
      ...DEFAULT_REGEX_SETTINGS,
      custom: { query: '"-\\w-.-"' },
      presets: [
        { id: 'p', name: 'Old', tab: 'custom', state: { query: 'rare' } },
        { id: 'q', name: 'Links', tab: 'vendor', state: { ...vendor, links: 3 } },
      ],
    };
    const r = resolveFeatureSettings(regexSettings, { version: 1, value: v1 });
    expect(r.custom.terms).toEqual([{ id: 'migrated', text: '-\\w-.-', op: 'and', regex: true }]);
    expect(r.presets).toHaveLength(2);
    expect(r.presets[0]?.state).toEqual({
      terms: [{ id: 'migrated', text: 'rare', op: 'and', regex: true }],
    });
  });
});
