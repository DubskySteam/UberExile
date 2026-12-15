import { describe, expect, it } from 'vitest';
import {
  CUSTOM_MARK_MAX,
  cleanCustomMark,
  composeName,
  GLYPH_TEST_ITEMS,
  glyphTestRows,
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
  usableMarks,
  usableStyles,
  usableThemes,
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

  it('treats ASCII styles and no mark as working', () => {
    for (const game of ['poe1', 'poe2'] as const) {
      expect(styleStatus(game, 'plain')).toBe('tested');
      expect(styleStatus(game, 'upper')).toBe('tested');
      expect(markStatus(game, 'none')).toBe('tested');
    }
    expect(markStatus('poe1', 'star')).toBe('untested');
  });

  it('pins the PoE2 glyph test: everything shows except two marks and the mathematical letters', () => {
    expect(markStatus('poe2', 'star')).toBe('tested');
    expect(markStatus('poe2', 'swords')).toBe('broken');
    expect(markStatus('poe2', 'white-square')).toBe('broken');
    expect(usableMarks('poe2')).toHaveLength(MARKS.length - 2);
    for (const id of ['small-caps', 'fullwidth', 'circled'] as const) {
      expect(styleStatus('poe2', id)).toBe('tested');
    }
    expect(glyphTestRows('poe2')).toEqual([]);
  });

  it('knows the mathematical letters do not show in PoE2', () => {
    for (const style of LETTER_STYLES.filter((s) => s.astral)) {
      expect(styleStatus('poe2', style.id), style.id).toBe('broken');
      expect(styleStatus('poe1', style.id), style.id).toBe('untested');
    }
    expect(usableStyles('poe2').map((s) => s.id)).toEqual([
      'plain',
      'small-caps',
      'fullwidth',
      'circled',
      'upper',
    ]);
    expect(usableStyles('poe1')).toHaveLength(LETTER_STYLES.length);
  });

  it('offers only themes that work in the game', () => {
    expect(usableThemes('poe2')).toHaveLength(THEMES.length);
    for (const t of usableThemes('poe2'))
      expect(styleStatus('poe2', t.style), t.id).not.toBe('broken');
    expect(usableMarks('poe1')).toHaveLength(MARKS.length);
  });
});

describe('glyph test', () => {
  it('numbers every sample once, marks first', () => {
    expect(GLYPH_TEST_ITEMS.map((i) => i.n)).toEqual(GLYPH_TEST_ITEMS.map((_, i) => i + 1));
    expect(GLYPH_TEST_ITEMS[0]).toMatchObject({ n: 1, mark: 'star', sample: '★' });
    expect(GLYPH_TEST_ITEMS.find((i) => i.mark === 'lenticular')?.sample).toBe('【】');
    expect(
      GLYPH_TEST_ITEMS.filter((i) => i.style === 'small-caps')
        .map((i) => i.sample)
        .join(''),
    ).toBe('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ');
  });

  it('packs untested samples into short rows and skips known results', () => {
    const rows = glyphTestRows('poe1', 20);
    expect(rows[0]?.text).toBe('1★ 2☆ 3✦ 4✧ 5◆ 6◇ 7♛');
    for (const row of rows) {
      expect(row.text.length <= 20 || row.items.length === 1, row.text).toBe(true);
    }
    const tested = rows.flatMap((r) => r.items);
    expect(tested).toHaveLength(GLYPH_TEST_ITEMS.length);
    expect(
      glyphTestRows('poe2')
        .flatMap((r) => r.items)
        .some((i) => i.style === 'bold'),
    ).toBe(false);
  });
});
