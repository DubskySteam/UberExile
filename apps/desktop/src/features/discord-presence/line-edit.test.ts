import { DEFAULT_PRESENCE_FIELDS as D, presenceLine } from '@uberexile/domain/presence';
import { createSession } from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import { movePart, placePart } from './line-edit';

const session = {
  ...createSession(0),
  character: { name: 'Exile', characterClass: 'Witch', level: 92 },
};
const reads = (show: typeof D) => presenceLine(show.state, { session, league: 'Standard' }, show);

describe('movePart', () => {
  it('moving a part with the arrows changes how the line reads', () => {
    expect(reads(D)).toBe('Witch · Level 92 · Standard');
    expect(reads(movePart(D, 'state', 'league', -1))).toBe('Witch · Standard · Level 92');
    expect(reads(movePart(D, 'state', 'class', 1))).toBe('Level 92 · Witch · Standard');
  });

  it('changes nothing at either end or for a part not on the line', () => {
    expect(movePart(D, 'state', 'class', -1)).toBe(D);
    expect(movePart(D, 'state', 'league', 1)).toBe(D);
    expect(movePart(D, 'state', 'zone', 1)).toBe(D);
  });
});

describe('placePart', () => {
  it('puts a part not shown on a line, before another part or at the end', () => {
    expect(placePart(D, 'deaths', 'state', 'level').state).toEqual([
      'class',
      'deaths',
      'level',
      'league',
    ]);
    expect(placePart(D, 'deaths', 'details').details).toEqual(['zone', 'areaLevel', 'deaths']);
  });

  it('moves a part between lines and within one, and back off both', () => {
    const moved = placePart(D, 'zone', 'state', 'class');
    expect(moved.details).toEqual(['areaLevel']);
    expect(moved.state).toEqual(['zone', 'class', 'level', 'league']);
    expect(placePart(D, 'league', 'state', 'class').state).toEqual(['league', 'class', 'level']);
    const off = placePart(D, 'level', null);
    expect(off.state).toEqual(['class', 'league']);
    expect(off.details).toEqual(D.details);
  });

  it('a part dropped right before itself stays where it is', () => {
    expect(placePart(D, 'level', 'state', 'level')).toBe(D);
  });
});
