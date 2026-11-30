import { describe, expect, it } from 'vitest';
import { buildCustomSearch, type CustomTerm, checkPattern } from './custom';

const t = (text: string, op: CustomTerm['op'] = 'and', regex = false): CustomTerm => ({
  text,
  op,
  regex,
});

describe('buildCustomSearch', () => {
  it('builds mixed AND / OR / NOT terms', () => {
    const r = buildCustomSearch(
      [t('rare'), t('life', 'or'), t('mana', 'or'), t('reflect', 'not'), t('less rec', 'not')],
      'poe1',
    );
    expect(r.query).toBe('rare "life|mana" "!reflect|less rec"');
    expect(r.fits).toBe(true);
  });

  it('escapes literal text and keeps regex text as typed', () => {
    const r = buildCustomSearch([t('+1 to Level'), t('-\\w-.-', 'and', true)], 'poe1');
    expect(r.query).toBe('"\\+1 to Level" -\\w-.-');
  });

  it('treats a single OR term like a required term and skips empty ones', () => {
    expect(buildCustomSearch([t('  '), t('life', 'or')], 'poe1').query).toBe('life');
  });

  it('leaves out terms with errors and reports issues per term', () => {
    const r = buildCustomSearch(
      [t('ok'), t('(broken', 'and', true), t('a"b', 'and', true)],
      'poe1',
    );
    expect(r.query).toBe('ok');
    expect(r.issues.map((i) => i.map((x) => x.level))).toEqual([[], ['error'], ['error']]);
  });
});

describe('checkPattern', () => {
  it.each([
    ['-\\w-.-', []],
    ['(-\\w){4}', []],
    ['[rgb]', []],
    ['(a', ['error']],
    ['(a)\\1', ['warning']],
    ['a\\b', ['warning']],
    ['(?<=x)y', ['warning']],
    ['a.*?b', ['warning']],
  ])('%s → %j', (pattern, levels) => {
    expect(checkPattern(pattern).map((i) => i.level)).toEqual(levels);
  });
});
