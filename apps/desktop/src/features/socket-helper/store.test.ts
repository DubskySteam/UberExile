import { beforeEach, describe, expect, it, vi } from 'vitest';
import { INITIAL_QUICK_STATE } from './state';
import { closeQuickView, quickStore, quickView } from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));

const ARMOUR = [
  'Item Class: Body Armours',
  'Rarity: Rare',
  'Doom Shell',
  'Astral Plate',
  '--------',
  'Requirements:',
  'Str: 180',
  '--------',
  'Sockets: R-R-B-G-R R',
].join('\n');

describe('socket-helper quick-view store', () => {
  beforeEach(() => quickStore.useStore.setState(INITIAL_QUICK_STATE, true));

  it('one press = one copy; the view goes loading → ready', async () => {
    const copy = vi.fn(async () => ARMOUR);
    const done = quickView({ copy, desired: () => ({ red: 0, green: 0, blue: 3 }) });
    expect(quickStore.getState().view?.status).toBe('loading');
    await done;
    expect(copy).toHaveBeenCalledOnce();
    expect(quickStore.getState().view).toMatchObject({
      status: 'ready',
      title: 'Doom Shell',
      seq: 1,
    });
  });

  it('closing while loading keeps it closed', async () => {
    let resolve: (t: string) => void = () => {};
    const done = quickView({
      copy: () => new Promise((r) => (resolve = r)),
      desired: () => ({ red: 1, green: 0, blue: 0 }),
    });
    closeQuickView();
    resolve(ARMOUR);
    await done;
    expect(quickStore.getState().view).toBeNull();
  });
});
