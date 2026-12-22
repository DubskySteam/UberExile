import { describe, expect, it, vi } from 'vitest';
import { startFeatures } from '@/core/feature';
import { collectHotkeyActions, sourcesFor } from '@/core/hotkeys';
import { gatedFeatures, keyWidgets, resolveWidgets } from '@/core/widgets';
import { socketHelper } from './index';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));

const keys = (game: 'poe1' | 'poe2') =>
  resolveWidgets(
    keyWidgets([socketHelper]),
    {},
    undefined,
    gatedFeatures([socketHelper], game),
  ).map((w) => w.key);
const actions = (game: 'poe1' | 'poe2') =>
  collectHotkeyActions([], sourcesFor([socketHelper], game)).map((a) => a.id);

describe('socket-helper game gating', () => {
  it('on PoE1 the widget and hotkey are active', () => {
    expect(keys('poe1')).toEqual(['socket-helper.quick-view']);
    expect(actions('poe1')).toEqual(['socket-helper.quick-view']);
  });

  it('on PoE2 the widget and hotkey are inactive', () => {
    expect(keys('poe2')).toEqual([]);
    expect(actions('poe2')).toEqual([]);
  });

  it('on PoE2 activate does not run', () => {
    const activate = vi.fn(() => () => {});
    const rt = startFeatures([{ ...socketHelper, activate }], {
      getGame: () => 'poe2',
      onGameChange: () => () => {},
      onLogEvent: () => () => {},
      onLogLines: () => () => {},
    });
    expect(activate).not.toHaveBeenCalled();
    expect(rt.active()).toEqual([]);
    rt.stop();
  });
});
