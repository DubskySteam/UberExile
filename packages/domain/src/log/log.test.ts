import { describe, expect, it } from 'vitest';
import { listFixturePairs, readExpected, readFixture } from '../test-utils/fixtures';
import { parseLine, parseLogEvent } from './index';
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

// Fixture harness: every logs/<name>.txt that has a <name>.expected.json is checked line by line.
// The expected file is an array with one entry per non-empty line: the LogEvent, or null.
describe.each(listFixturePairs('poe1', 'logs'))('poe1 log fixture %s', (name) => {
  it('parses every line as expected', () => {
    const lines = readFixture('poe1', 'logs', `${name}.txt`)
      .split('\n')
      .filter((l) => l.trim().length > 0);
    const expected = readExpected<(LogEvent | null)[]>('poe1', 'logs', name);
    expect(lines.map((l) => parseLogEvent(l, 'poe1')?.event ?? null)).toEqual(expected);
  });
});
