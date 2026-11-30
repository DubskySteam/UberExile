import { describe, expect, it } from 'vitest';
import { parseItem } from '../item';
import { readFixture } from '../test-utils/fixtures';
import { socketInfoFromItem } from './index';

const item = (name: string) => {
  const parsed = parseItem(readFixture('poe1', 'items', `${name}.txt`), 'poe1');
  if (!parsed) throw new Error(name);
  return parsed;
};

describe('socketInfoFromItem', () => {
  it('reads requirements and counts sockets across groups', () => {
    expect(socketInfoFromItem(item('syn-rare-body-armour'))).toEqual({
      requirements: { str: 180, dex: 0, int: 0 },
      socketCount: 6,
    });
  });

  it('items without requirements use 0 (the model treats that as 1/1/1)', () => {
    expect(socketInfoFromItem(item('syn-unique-tabula-rasa'))).toEqual({
      requirements: { str: 0, dex: 0, int: 0 },
      socketCount: 6,
    });
  });

  it('items without sockets give null', () => {
    expect(socketInfoFromItem(item('syn-currency-divine'))).toBeNull();
    expect(socketInfoFromItem(item('syn-unique-goldrim'))).toBeNull();
  });
});
