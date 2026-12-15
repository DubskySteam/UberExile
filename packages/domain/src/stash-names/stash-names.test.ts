import { describe, expect, it } from 'vitest';
import {
  CUSTOM_MARK_MAX,
  cleanCustomMark,
  composeName,
  LETTER_STYLE_IDS,
  LETTER_STYLES,
  letterStyle,
  MARK_IDS,
  MARKS,
  mark,
  markStatus,
  mirrorMark,
  NAME_MAX_LENGTH,
  nameLength,
  styleStatus,
  THEMES,
} from '.';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

describe('letter styles', () => {
  it('cover every id once, in table order', () => {
    expect(LETTER_STYLES.map((s) => s.id)).toEqual([...LETTER_STYLE_IDS]);
  });

  it.each([
    ['plain', 'Currency 1!', 'Currency 1!'],
    ['small-caps', 'Currency', 'ᴄᴜʀʀᴇɴᴄʏ'],
    ['small-caps', 'Quix', 'ǫᴜɪx'],
    ['fullwidth', 'Maps 2!', 'Ｍａｐｓ ２！'],
    ['circled', 'Gem 10', 'Ⓖⓔⓜ ①⓪'],
    ['upper', 'Dump', 'DUMP'],
    ['bold', 'Az9', '𝐀𝐳𝟗'],
    ['bold-script', 'Az', '𝓐𝔃'],
    ['blackletter', 'Az', '𝕬𝖟'],
    ['sans-bold', 'Az9', '𝗔𝘇𝟵'],
    ['monospace', 'Az9', '𝙰𝚣𝟿'],
  ] as const)('%s turns %j into %j', (id, input, out) => {
    expect(letterStyle(id).apply(input)).toBe(out);
  });

  it('map every letter to one character and leave symbols alone', () => {
    for (const style of LETTER_STYLES) {
      const out = Array.from(style.apply(ALPHABET));
      expect(out, style.id).toHaveLength(ALPHABET.length);
      expect(style.apply('★ ✦'), style.id).toBe('★ ✦');
    }
  });

  it('flag the styles that need two UTF-16 units per letter', () => {
    for (const style of LETTER_STYLES) {
      const units = style.apply('a').length;
      expect(style.astral, style.id).toBe(units === 2);
    }
  });

  it('pass through letters they have no form for (accents)', () => {
    expect(letterStyle('bold').apply('Ö')).toBe('Ö');
  });
});

describe('marks', () => {
  it('cover every id once, in table order', () => {
    expect(MARKS.map((m) => m.id)).toEqual([...MARK_IDS]);
  });

  it('mirror brackets and keep symmetric glyphs', () => {
    expect(mirrorMark('【')).toBe('】');
    expect(mirrorMark('꧁★')).toBe('★꧂');
    expect(mirrorMark('[(')).toBe(')]');
    expect(mirrorMark('★')).toBe('★');
    expect(mirrorMark('')).toBe('');
  });

  it('mirror each table mark onto its own right glyph', () => {
    for (const m of MARKS) expect(mirrorMark(m.left), m.id).toBe(m.right);
  });

  it('clean typed-in marks', () => {
    expect(cleanCustomMark('  ✿ \n')).toBe('✿');
    expect(cleanCustomMark('a\u0007b')).toBe('ab');
    expect(Array.from(cleanCustomMark('𝐀𝐁𝐂𝐃𝐄𝐅'))).toHaveLength(CUSTOM_MARK_MAX);
  });

  it('build themes from known marks and styles', () => {
    for (const t of THEMES) {
      expect(() => [mark(t.left), mark(t.right), letterStyle(t.style)], t.id).not.toThrow();
    }
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
  });
});

describe('composeName', () => {
  it('spaces ordinary marks and hugs brackets', () => {
    expect(composeName('Currency', 'small-caps', '★', '★')).toBe('★ ᴄᴜʀʀᴇɴᴄʏ ★');
    expect(composeName('Maps', 'fullwidth', '【', '】')).toBe('【Ｍａｐｓ】');
    expect(composeName('Maps', 'plain', '«', '»')).toBe('« Maps »');
    expect(composeName('Maps', 'plain', '♛')).toBe('♛ Maps');
  });

  it('trims the text and gives nothing for empty text', () => {
    expect(composeName('  Dump ', 'plain', '┃')).toBe('┃ Dump');
    expect(composeName('   ', 'plain', '★', '★')).toBe('');
  });
});

describe('length and status', () => {
  it('counts UTF-16 units', () => {
    expect(nameLength('Maps')).toBe(4);
    expect(nameLength('𝐌𝐚𝐩𝐬')).toBe(8);
    expect(nameLength('★ ᴍᴀᴘꜱ ★')).toBe(8);
  });

  it('knows no limit yet', () => {
    expect(NAME_MAX_LENGTH).toEqual({ poe1: null, poe2: null });
  });

  it('treats ASCII styles and no mark as working, everything else as untested', () => {
    for (const game of ['poe1', 'poe2'] as const) {
      expect(styleStatus(game, 'plain')).toBe('tested');
      expect(styleStatus(game, 'upper')).toBe('tested');
      expect(styleStatus(game, 'bold')).toBe('untested');
      expect(markStatus(game, 'none')).toBe('tested');
      expect(markStatus(game, 'star')).toBe('untested');
    }
  });
});
