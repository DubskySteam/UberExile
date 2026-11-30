import { describe, expect, it } from 'vitest';
import { needsQuadTab, stashCellRect, stashGridCells, stashTabKind } from './stash-grid';

describe('stash grid', () => {
  it('knows the grid sizes', () => {
    expect(stashGridCells('poe1', 'normal')).toBe(12);
    expect(stashGridCells('poe1', 'quad')).toBe(24);
  });

  it('detects quad tabs from coordinates or a known tab name', () => {
    expect(needsQuadTab('poe1', { left: 12, top: 12 })).toBe(false);
    expect(needsQuadTab('poe1', { left: 13, top: 1 })).toBe(true);
    const pos = { tab: 'Sale', left: 3, top: 4 };
    expect(stashTabKind('poe1', pos, [])).toBe('normal');
    expect(stashTabKind('poe1', pos, ['Sale'])).toBe('quad');
    expect(stashTabKind('poe1', { ...pos, top: 20 }, [])).toBe('quad');
  });

  it('maps 1-based cells to fractions', () => {
    expect(stashCellRect('poe1', 'normal', { left: 1, top: 1 })).toEqual({
      x: 0,
      y: 0,
      size: 1 / 12,
    });
    expect(stashCellRect('poe1', 'quad', { left: 24, top: 13 })).toEqual({
      x: 23 / 24,
      y: 12 / 24,
      size: 1 / 24,
    });
  });

  it('rejects cells outside the grid', () => {
    expect(stashCellRect('poe1', 'normal', { left: 13, top: 1 })).toBeNull();
    expect(stashCellRect('poe1', 'normal', { left: 0, top: 1 })).toBeNull();
    expect(stashCellRect('poe1', 'quad', { left: 1.5, top: 1 })).toBeNull();
  });
});
