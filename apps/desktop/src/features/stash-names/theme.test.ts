import { THEMES } from '@uberexile/domain/stash-names';
import { describe, expect, it } from 'vitest';
import { DEFAULT_STASH_NAMES_SETTINGS, stashNamesSettings } from './settings';
import {
  activeTheme,
  applyTheme,
  glyphWarning,
  resolveMarks,
  type ThemeState,
  tabNames,
} from './theme';

const base: ThemeState = DEFAULT_STASH_NAMES_SETTINGS;

describe('resolveMarks', () => {
  it('uses the picked marks', () => {
    expect(resolveMarks({ ...base, left: 'star', right: 'skull' })).toEqual({
      left: '★',
      right: '☠',
    });
  });

  it('mirrors the left mark, typed-in ones too', () => {
    expect(resolveMarks({ ...base, left: 'lenticular', mirror: true })).toEqual({
      left: '【',
      right: '】',
    });
    expect(resolveMarks({ ...base, mirror: true, customLeft: '꧁★' })).toEqual({
      left: '꧁★',
      right: '★꧂',
    });
  });

  it('lets typed-in marks win over picked ones', () => {
    expect(resolveMarks({ ...base, customLeft: '✿', customRight: '❀' })).toEqual({
      left: '✿',
      right: '❀',
    });
  });
});

describe('themes', () => {
  it('round-trip: applying a theme makes it the active one', () => {
    for (const t of THEMES) expect(activeTheme(applyTheme(t))?.id, t.id).toBe(t.id);
  });

  it('defaults to Royal and turns custom after a hand edit', () => {
    expect(activeTheme(base)?.id).toBe('royal');
    expect(activeTheme({ ...base, style: 'bold' })).toBeUndefined();
    expect(activeTheme({ ...base, customLeft: '✿' })).toBeUndefined();
  });

  it('names every tab, empty text gives an empty name', () => {
    const crest = THEMES.find((t) => t.id === 'crest');
    if (!crest) throw new Error('crest theme missing');
    const s = applyTheme(crest);
    expect(tabNames(['Maps', ' '], s)).toEqual(['【Ｍａｐｓ】', '']);
  });
});

describe('glyphWarning', () => {
  it('names astral styles, then typed-in marks, then untested glyphs', () => {
    expect(glyphWarning('poe1', { ...base, style: 'bold-script' })).toBe(
      'Bold script may not render in game.',
    );
    expect(glyphWarning('poe2', { ...base, style: 'bold-script' })).toBe(
      'Part of this theme does not show in game.',
    );
    expect(glyphWarning('poe2', { ...base, customLeft: '✿' })).toMatch(/Typed-in/);
    expect(glyphWarning('poe1', base)).toMatch(/not tested/);
    expect(glyphWarning('poe2', { ...base, left: 'swords' })).toMatch(/does not show/);
  });

  it('is quiet for glyphs checked in game', () => {
    expect(glyphWarning('poe2', { ...base, left: 'none', style: 'upper' })).toBeNull();
    expect(glyphWarning('poe2', base)).toBeNull();
  });
});

describe('settings', () => {
  it('accept the defaults and repair unknown ids', () => {
    expect(stashNamesSettings.schema.parse(DEFAULT_STASH_NAMES_SETTINGS)).toEqual(
      DEFAULT_STASH_NAMES_SETTINGS,
    );
    const parsed = stashNamesSettings.schema.parse({
      ...DEFAULT_STASH_NAMES_SETTINGS,
      left: 'gone',
      style: 'gone',
    });
    expect(parsed.left).toBe('crown');
    expect(parsed.style).toBe('small-caps');
  });
});
