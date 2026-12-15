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
  packGlyphRows,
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
    ['boxed', 'Maps 2', '🇲🇦🇵🇸 2'],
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

  it('knows the limit from in game', () => {
    expect(NAME_MAX_LENGTH).toEqual({ poe1: 31, poe2: 31 });
  });

  it('treats ASCII styles and no mark as working', () => {
    for (const game of ['poe1', 'poe2'] as const) {
      expect(styleStatus(game, 'plain')).toBe('tested');
      expect(styleStatus(game, 'upper')).toBe('tested');
      expect(markStatus(game, 'none')).toBe('tested');
    }
  });

  it.each(['poe1', 'poe2'] as const)(
    'pins the glyph test in %s: all but two marks and the mathematical letters show',
    (game) => {
      expect(markStatus(game, 'star')).toBe('tested');
      expect(markStatus(game, 'swords')).toBe('broken');
      expect(markStatus(game, 'white-square')).toBe('broken');
      expect(usableMarks(game)).toHaveLength(MARKS.length - 2);
      for (const id of ['small-caps', 'fullwidth', 'circled'] as const) {
        expect(styleStatus(game, id)).toBe('tested');
      }
      for (const id of ['bold', 'bold-script', 'blackletter', 'sans-bold', 'monospace'] as const) {
        expect(styleStatus(game, id)).toBe('broken');
      }
      expect(styleStatus(game, 'boxed')).toBe('untested');
      expect(usableStyles(game).map((s) => s.id)).toEqual([
        'plain',
        'small-caps',
        'fullwidth',
        'circled',
        'upper',
        'boxed',
      ]);
    },
  );

  it('offers only themes that work in the game', () => {
    expect(usableThemes('poe2')).toHaveLength(THEMES.length);
    for (const t of usableThemes('poe2'))
      expect(styleStatus('poe2', t.style), t.id).not.toBe('broken');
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
    // Numbers already reported in game must never move.
    expect(GLYPH_TEST_ITEMS[7]?.mark).toBe('swords');
    expect(GLYPH_TEST_ITEMS[14]?.mark).toBe('white-square');
  });

  it('packs samples into rows that fit', () => {
    const rows = packGlyphRows(GLYPH_TEST_ITEMS, 20);
    expect(rows[0]?.text).toBe('1★ 2☆ 3✦ 4✧ 5◆ 6◇ 7♛');
    for (const row of rows) {
      expect(row.text.length <= 20 || row.items.length === 1, row.text).toBe(true);
    }
    expect(rows.flatMap((r) => r.items)).toHaveLength(GLYPH_TEST_ITEMS.length);
  });

  it('leaves only the untested Boxed samples to check, one per row', () => {
    const rows = glyphTestRows('poe2');
    expect(rows.map((r) => r.items.map((i) => i.n))).toEqual([[35], [36], [37], [38], [39]]);
    expect(rows[0]?.text).toBe('35🇨🇺🇷🇷🇪🇳🇨🇾');
    expect(rows[1]?.text).toBe('36🇨\u200b🇺\u200b🇷\u200b🇷\u200b🇪\u200b🇳\u200b🇨\u200b🇾');
    expect(rows[4]?.text).toBe('39🇨 🇺 🇷 🇷 🇪 🇳 🇨 🇾');
    for (const row of rows) expect(row.text.length).toBeLessThanOrEqual(31);
  });
});
