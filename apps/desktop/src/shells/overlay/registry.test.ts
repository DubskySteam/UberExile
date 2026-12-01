import { describe, expect, it } from 'vitest';
import { keyWidgets } from '@/core/widgets';
import { FEATURES } from '../main/registry';
import { WIDGETS } from './registry';

describe('overlay registry', () => {
  it('lists the same widgets as the main registry, in the same order', () => {
    expect(WIDGETS.map((w) => w.key)).toEqual(keyWidgets(FEATURES).map((w) => w.key));
  });

  it('has unique widget keys', () => {
    const keys = WIDGETS.map((w) => w.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
