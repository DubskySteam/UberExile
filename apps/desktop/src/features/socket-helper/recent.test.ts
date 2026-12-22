import { describe, expect, it } from 'vitest';
import { resolveFeatureSettings } from '@/core/settings';
import { addRecent, attributeBase, coloursText, recentSummary, updateRecent } from './recent';
import { DEFAULT_SOCKET_SETTINGS, MAX_RECENT, type RecentItem, socketSettings } from './settings';

const input = DEFAULT_SOCKET_SETTINGS.lastInput;
const item = (id: string, name = id): RecentItem => ({ id, name, input });

describe('naming an input', () => {
  it('names the attribute base and the wanted colours', () => {
    expect(attributeBase({ str: 111, dex: 0, int: 111 })).toBe('Str and Int');
    expect(attributeBase({ str: 0, dex: 155, int: 0 })).toBe('Dex');
    expect(attributeBase({ str: 1, dex: 1, int: 1 })).toBe('Str, Dex and Int');
    expect(attributeBase({ str: 0, dex: 0, int: 0 })).toBe('No attribute');
    expect(coloursText({ red: 3, green: 1, blue: 2 })).toBe('3 red, 1 green, 2 blue');
    expect(coloursText({ red: 0, green: 2, blue: 0 })).toBe('2 green');
    expect(
      recentSummary({
        ...item('a'),
        input: {
          ...input,
          requirements: { str: 0, dex: 90, int: 0 },
          desired: { red: 2, green: 4, blue: 0 },
        },
      }),
    ).toBe('Dex · 2 red, 4 green');
  });
});

describe('recent items', () => {
  it('puts a paste first, replaces the same item and keeps the newest few', () => {
    const list = addRecent(
      [item('a', 'Lion Pelt'), item('b', 'Thicket Bow')],
      item('c', 'Lion Pelt'),
    );
    expect(list.map((r) => r.id)).toEqual(['c', 'b']);
    let many: RecentItem[] = [];
    for (let i = 0; i < MAX_RECENT + 2; i++) many = addRecent(many, item(String(i)));
    expect(many).toHaveLength(MAX_RECENT);
    expect(many[0]?.id).toBe(String(MAX_RECENT + 1));
  });

  it('keeps the colours last wanted for the picked item', () => {
    const desired = { red: 3, green: 1, blue: 2 };
    const list = updateRecent([item('a'), item('b')], 'b', { ...input, desired });
    expect(list[1]?.input.desired).toEqual(desired);
    expect(list[0]?.input.desired).toEqual(input.desired);
  });

  it('starts empty for settings saved before the list existed', () => {
    const s = resolveFeatureSettings(socketSettings, { version: 1, value: { lastInput: input } });
    expect(s.recent).toEqual([]);
    expect(s.lastInput).toEqual(input);
  });
});
