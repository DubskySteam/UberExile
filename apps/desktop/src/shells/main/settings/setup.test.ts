import { describe, expect, it } from 'vitest';
import { agoWords, type SetupInput, setupInsight, setupTiles } from './setup';

const fine: SetupInput = {
  log: 'watching',
  game: 'poe1',
  window: 'focused',
  version: '0.15.1',
  update: 'current',
  newVersion: null,
  overlayKey: 'Ctrl+Shift+Space',
  crashReports: false,
  data: { bytes: '14 MB', leagues: 2 },
};

describe('setupTiles', () => {
  it('reads like the board when everything works', () => {
    expect(setupTiles(fine).map((t) => [t.label, t.value, t.note])).toEqual([
      ['Client.txt', 'Found', 'watched'],
      ['Game', 'Path of Exile', 'in focus'],
      ['Version', '0.15.1', 'the latest'],
      ['Overlay key', 'Ctrl+Shift+Space', 'show or hide'],
      ['Crash reports', 'Off', 'nothing is sent'],
      ['Data on this PC', '14 MB', '2 leagues'],
    ]);
  });

  it('says what is missing', () => {
    const tiles = setupTiles({
      ...fine,
      log: 'missing',
      update: 'available',
      newVersion: '0.16.0',
      overlayKey: null,
      data: 'reading',
    });
    expect(tiles[0]).toMatchObject({ value: 'Not found', tone: 'danger' });
    expect(tiles[2]?.note).toBe('0.16.0 is ready');
    expect(tiles[3]).toMatchObject({ value: 'None', note: 'set one in Hotkeys', dim: true });
    expect(setupTiles({ ...fine, update: 'idle' })[2]?.dim).toBeUndefined();
    expect(tiles[5]).toMatchObject({ value: '…', note: 'reading' });
    expect(setupTiles({ ...fine, data: 'failed' })[5]).toMatchObject({ value: "Can't read" });
  });
});

describe('setupInsight', () => {
  it('puts the log first, then an update, else says everything works', () => {
    expect(setupInsight({ ...fine, log: 'missing' }, null, 0)).toMatch(/^Client\.txt wasn't found/);
    expect(setupInsight({ ...fine, update: 'available', newVersion: '0.16.0' }, null, 0)).toBe(
      'Version 0.16.0 is ready to install in Updates.',
    );
    expect(setupInsight(fine, 10_000, 12_000)).toBe(
      'Everything works. The last log line arrived just now.',
    );
    expect(setupInsight(fine, null, 0)).toBe(
      'Everything works. No log line has arrived since the app started.',
    );
  });

  it('words how long ago', () => {
    expect(agoWords(2_000)).toBe('just now');
    expect(agoWords(12_000)).toBe('12 seconds ago');
    expect(agoWords(61_000)).toBe('1 minute ago');
    expect(agoWords(3 * 3_600_000)).toBe('3 hours ago');
    expect(agoWords(50 * 3_600_000)).toBe('2 days ago');
  });
});
