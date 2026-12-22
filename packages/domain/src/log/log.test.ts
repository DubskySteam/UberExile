import { describe, expect, it } from 'vitest';
import { listFixturePairs, readExpected, readFixture } from '../test-utils/fixtures';
import { logTimeMs, parseLine, parseLogEvent } from './index';
import type { LogEvent } from './types';

describe('parseLine', () => {
  it('splits the fixed prefix and strips CR', () => {
    const raw =
      "2026/11/21 14:03:12 123456789 cff94598 [INFO Client 12345] : You have entered Lioneye's Watch.\r";
    expect(parseLine(raw)).toEqual({
      timestamp: '2026/11/21 14:03:12',
      uptimeMs: 123456789,
      hash: 'cff94598',
      level: 'INFO',
      pid: 12345,
      message: ": You have entered Lioneye's Watch.",
    });
  });

  it('returns null for lines without the standard prefix', () => {
    expect(parseLine('***** LOG FILE OPENING *****')).toBeNull();
    expect(parseLine('')).toBeNull();
  });
});

describe('logTimeMs', () => {
  it('reads the local time like Date does', () => {
    expect(logTimeMs('2026/11/21 14:03:12')).toBe(new Date(2026, 10, 21, 14, 3, 12).getTime());
  });

  it('returns null for anything else', () => {
    expect(logTimeMs('2026-11-21 14:03:12')).toBeNull();
    expect(logTimeMs('2026/13/01 14:03:12')).toBeNull();
    expect(logTimeMs('2026/02/30 14:03:12')).toBeNull();
    expect(logTimeMs('')).toBeNull();
  });
});

// Fixture harness: every logs/<name>.txt that has a <name>.expected.json is checked line by line.
// The expected file is an array with one entry per non-empty line: the LogEvent, or null.
const GAMES = ['poe1', 'poe2'] as const;
const fixtureCases = GAMES.flatMap((game) =>
  listFixturePairs(game, 'logs').map((name) => [game, name] as const),
);

describe.each(fixtureCases)('%s log fixture %s', (game, name) => {
  it('parses every line as expected', () => {
    const lines = readFixture(game, 'logs', `${name}.txt`)
      .split('\n')
      .filter((l) => l.trim().length > 0);
    const expected = readExpected<(LogEvent | null)[]>(game, 'logs', name);
    expect(lines.map((l) => parseLogEvent(l, game)?.event ?? null)).toEqual(expected);
  });
});

describe('zone lines per game', () => {
  const entered = "2026/11/22 10:00:00 1 abc [INFO Client 1] : You have entered Lioneye's Watch.";
  const scene =
    '2026/11/22 10:00:00 1 abc [INFO Client 1] [SCENE] Set Source [Clearfell Encampment]';

  it('reads "You have entered" only for PoE1 and scene lines only for PoE2', () => {
    expect(parseLogEvent(entered, 'poe1')?.event).toEqual({
      type: 'area.entered',
      area: "Lioneye's Watch",
    });
    expect(parseLogEvent(entered, 'poe2')).toBeNull();
    expect(parseLogEvent(scene, 'poe2')?.event).toEqual({
      type: 'area.entered',
      area: 'Clearfell Encampment',
    });
    expect(parseLogEvent(scene, 'poe1')).toBeNull();
  });
});
