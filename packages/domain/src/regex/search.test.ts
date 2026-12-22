import { describe, expect, it } from 'vitest';
import { anyOf, buildSearch, escapeTerm, SEARCH_MAX_LENGTH, searchSegments } from './search';

describe('buildSearch', () => {
  it('joins AND terms with spaces and quotes terms containing spaces', () => {
    const r = buildSearch([{ pattern: 'rare' }, { pattern: 'increased movement' }], 'poe1');
    expect(r.query).toBe('rare "increased movement"');
  });

  it('leaves single-word terms unquoted and skips empty ones', () => {
    expect(buildSearch([{ pattern: ' -\\w-.- ' }, { pattern: '  ' }], 'poe1').query).toBe(
      '-\\w-.-',
    );
    expect(buildSearch([], 'poe1')).toEqual({ query: '', length: 0, fits: true });
  });

  it('supports ! negation inside and outside quotes', () => {
    expect(buildSearch([{ pattern: 'reflect', negate: true }], 'poe1').query).toBe('!reflect');
    expect(buildSearch([{ pattern: 'less recovery', negate: true }], 'poe1').query).toBe(
      '"!less recovery"',
    );
  });

  it('quotes | alternation so "!a|b" means neither', () => {
    const r = buildSearch(
      [{ pattern: anyOf(['reflect', 'less rec']), negate: true }, { pattern: 'pack' }],
      'poe1',
    );
    expect(r.query).toBe('"!reflect|less rec" pack');
  });

  it('rejects raw patterns with a double quote', () => {
    expect(() => buildSearch([{ pattern: 'a"b' }], 'poe1')).toThrow();
  });

  it('reports length (quotes included) and whether it fits SEARCH_MAX_LENGTH', () => {
    const max = SEARCH_MAX_LENGTH.poe1;
    // pattern is max - 1 chars; the two quotes push it over the limit
    const quoted = buildSearch([{ pattern: `${'a'.repeat(max - 3)} b` }], 'poe1');
    expect(quoted.length).toBe(max + 1);
    expect(quoted.fits).toBe(false);
    const fits = buildSearch([{ pattern: 'a'.repeat(max) }], 'poe1');
    expect(fits).toMatchObject({ length: max, fits: true });
    expect(buildSearch([{ pattern: 'a'.repeat(max + 1) }], 'poe2').fits).toBe(false);
  });

  it('allows PoE2 the same 250 characters since patch 0.5.0', () => {
    expect(SEARCH_MAX_LENGTH.poe2).toBe(250);
    expect(buildSearch([{ pattern: 'a'.repeat(250) }], 'poe2').fits).toBe(true);
  });
});

describe('escapeTerm', () => {
  it('escapes regex specials so the text matches literally', () => {
    expect(escapeTerm('+1 to Level (Gems)')).toBe('\\+1 to Level \\(Gems\\)');
    expect(escapeTerm('a.b*c?d[e]f{g}^h$i|j\\k')).toBe(
      'a\\.b\\*c\\?d\\[e\\]f\\{g\\}\\^h\\$i\\|j\\\\k',
    );
  });

  it('replaces double quotes with a wildcard and is usable in buildSearch', () => {
    const p = escapeTerm('say "hi"');
    expect(p).toBe('say .hi.');
    expect(buildSearch([{ pattern: p }], 'poe1').query).toBe('"say .hi."');
  });

  it('escaped text matches the original as a JS regex (case-insensitive)', () => {
    const text = 'Adds (5-10) Fire Damage | 25% increased Speed.';
    expect(new RegExp(escapeTerm(text), 'i').test(text.toUpperCase())).toBe(true);
  });
});

describe('anyOf', () => {
  it('joins alternatives with | and drops empty/duplicate entries', () => {
    expect(anyOf(['life', ' mana ', '', 'life'])).toBe('life|mana');
  });
});

describe('searchSegments', () => {
  const kinds = (q: string) => searchSegments(q).map((s) => `${s.kind}:${s.text}`);

  it('tells avoided terms from wanted ones and keeps the quotes as marks', () => {
    expect(kinds('"!eflec|rege" "m q.*(7\\d)%" ze')).toEqual([
      'mark:"!',
      'exclude:eflec|rege',
      'mark:" "',
      'include:m q.*(7\\d)%',
      'mark:" ',
      'include:ze',
    ]);
    expect(kinds('!curs')).toEqual(['mark:!', 'exclude:curs']);
  });

  it('gives back the string unchanged, even with an open quote', () => {
    for (const q of ['', '"!a|b', 'a  b', '"x" !y "z"']) {
      expect(
        searchSegments(q)
          .map((s) => s.text)
          .join(''),
      ).toBe(q);
    }
  });
});
