import { describe, expect, it } from 'vitest';
import { exportSettings } from './settings';

const parse = (v: unknown) => exportSettings.schema.parse(v);

describe('export settings (features.export)', () => {
  it('pins the defaults', () => {
    expect(exportSettings.defaults).toEqual({
      pick: 'trade',
      size: 'discord',
      theme: 'app',
      show: { otherNames: false, characterNames: true, league: true },
      trade: {
        range: '7d',
        from: '',
        to: '',
        side: 'sold',
        sections: ['totals', 'days', 'top'],
        topBy: 'price',
      },
      session: {
        which: 'current',
        picked: null,
        sections: ['numbers', 'runs', 'trades', 'character'],
      },
      maps: { range: '7d', from: '', to: '', chart: 'days', list: 'most' },
      hotkeys: { include: ['tools', 'commands'], layout: 'tool' },
      league: {
        which: 'current',
        character: null,
        sections: ['totals', 'weeks', 'highlights', 'trades'],
      },
      campaign: { run: null, compare: 'best', sections: ['totals', 'chart', 'swings'] },
    });
  });

  it('keeps the other fields when one is broken', () => {
    const s = parse({
      pick: 'nonsense',
      size: 'tall',
      show: { otherNames: 'yes', characterNames: false },
      trade: { range: 'custom', from: '2026-12-01', to: 'not a day', side: 'all' },
      league: { which: 'last', character: 42 },
    });
    expect(s.pick).toBe('trade');
    expect(s.size).toBe('tall');
    expect(s.show).toEqual({ otherNames: false, characterNames: false, league: true });
    expect(s.trade).toMatchObject({ range: 'custom', from: '2026-12-01', to: '', side: 'all' });
    expect(s.league).toMatchObject({ which: 'last', character: null });
    expect(parse({ campaign: { run: 'x', compare: 'x' } }).campaign).toEqual({
      run: null,
      compare: 'best',
      sections: ['totals', 'chart', 'swings'],
    });
  });

  it('drops an unknown section and keeps the known ones', () => {
    // A whole list fails on one bad value, so it falls back to every section.
    expect(parse({ trade: { sections: ['totals', 'pie'] } }).trade.sections).toEqual([
      'totals',
      'days',
      'top',
    ]);
    expect(parse({ trade: { sections: ['top'] } }).trade.sections).toEqual(['top']);
  });

  it('accepts a theme that exists and falls back for one that does not', () => {
    expect(parse({ theme: 'abyss' }).theme).toBe('abyss');
    expect(parse({ theme: 'neon' }).theme).toBe('app');
  });
});
