import { parseItem } from '@uberexile/domain/item';
import { beforeEach, describe, expect, it } from 'vitest';
import { importPins, pinsFromText, pinsToText } from './pin-list';
import { type InspectedItem, MAX_PINS, useInspected } from './recent-items';

const TEXT = ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb'].join('\n');
const ITEM = parseItem(TEXT, 'poe1');
if (!ITEM) throw new Error('fixture text must parse');

const entry = (id: string, over: Partial<InspectedItem> = {}): InspectedItem => ({
  id,
  game: 'poe1',
  league: 'Standard',
  title: 'Divine Orb',
  subtitle: null,
  status: 'inspected',
  item: ITEM,
  quote: null,
  trade: null,
  at: 1000,
  pinned: true,
  pinnedAt: 3000,
  ...over,
});

beforeEach(() => useInspected.setState({ items: [], selectedId: null, notice: null }));

describe('pin list text', () => {
  it('round-trips the pinned items only', () => {
    const text = pinsToText([entry('a'), entry('b', { pinned: undefined }), entry('c')]);
    expect(pinsFromText(text)?.map((p) => [p.id, p.pinned])).toEqual([
      ['a', true],
      ['c', true],
    ]);
  });

  it('reads a list saved with a byte order mark and keeps only the valid pins', () => {
    const text = pinsToText([entry('a')]).replace('"pins": [', '"pins": [{"id": 42},');
    expect(pinsFromText(`\uFEFF\n${text}\n`)?.map((p) => p.id)).toEqual(['a']);
  });

  it('takes no other text for a pin list', () => {
    expect(pinsFromText('Divine Orb')).toBeNull();
    expect(pinsFromText('{"pins": []}')).toBeNull();
    expect(pinsFromText('[1, 2]')).toBeNull();
  });
});

describe('importPins', () => {
  it('adds new pins behind the current entries and skips ids already there', () => {
    useInspected.setState({ items: [entry('a')] });
    expect(importPins([entry('a'), entry('b')])).toEqual({ added: 1, skipped: 1 });
    expect(useInspected.getState().items.map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('stops at the pin limit', () => {
    const full = Array.from({ length: MAX_PINS - 1 }, (_, i) => entry(`p${i}`));
    useInspected.setState({ items: full });
    expect(importPins([entry('x'), entry('y')])).toEqual({ added: 1, skipped: 1 });
  });
});
