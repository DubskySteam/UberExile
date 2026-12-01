import { describe, expect, it, vi } from 'vitest';
import { useInspected } from './recent-items';
import { INITIAL_INSPECTOR_STATE } from './state';
import { type CheckDeps, checkHovered, inspectorStore, startDashboardRequests } from './store';

vi.mock('@/core/hotkeys', async (original) => ({
  ...(await original<typeof import('@/core/hotkeys')>()),
  holdKey: vi.fn(),
}));
vi.mock('@/core/game', () => ({
  useGameWindow: { getState: () => ({ state: 'notRunning' }), subscribe: () => () => {} },
}));

const GOLDRIM = ['Item Class: Helmets', 'Rarity: Unique', 'Goldrim', 'Leather Cap'].join('\n');
const deps: CheckDeps = {
  copy: async () => GOLDRIM,
  game: () => 'poe1',
  league: () => 'Standard',
  overview: async () => {
    throw new Error('unused');
  },
  now: () => new Date(),
  display: () => 'overlay',
  reveal: vi.fn(),
};

describe('overlay "Open dashboard"', () => {
  it('selects the check on the page, closes the popup and reveals the app once', async () => {
    inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE, true);
    useInspected.setState({ items: [], selectedId: null, notice: null }, true);
    const reveal = vi.fn();
    const stop = startDashboardRequests(reveal);
    await checkHovered('inspect', deps);
    await checkHovered('inspect', deps);
    const [newest, older] = useInspected.getState().items;
    const { seq } = inspectorStore.getState();
    // Older seqs are ignored; the open popup's request runs.
    inspectorStore.dispatch('requestDashboard', seq - 1);
    expect(reveal).not.toHaveBeenCalled();
    useInspected.setState({ selectedId: older?.id ?? null });
    inspectorStore.dispatch('requestDashboard', seq);
    expect(reveal).toHaveBeenCalledOnce();
    expect(useInspected.getState().selectedId).toBe(newest?.id);
    expect(inspectorStore.getState()).toMatchObject({ popup: null, dashboardRequest: null });
    stop();
  });
});
