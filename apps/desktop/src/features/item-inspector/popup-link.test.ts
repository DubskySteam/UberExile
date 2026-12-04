import { afterEach, describe, expect, it, vi } from 'vitest';
import { popupLink, startLinkRequests } from './popup-link';
import { INITIAL_INSPECTOR_STATE, type PopupContent, type PopupTrade } from './state';
import { inspectorStore } from './store';

const content = (extra: Partial<PopupContent>): PopupContent => ({
  status: 'priced',
  title: 'x',
  subtitle: null,
  league: 'Standard',
  ...extra,
});

const trade = (tradeUrl: string | null) => ({ tradeUrl }) as PopupTrade;
const quote = { ninjaUrl: 'https://poe.ninja/x' } as PopupContent['quote'];

afterEach(() => inspectorStore.useStore.setState(INITIAL_INSPECTOR_STATE));

describe('popupLink', () => {
  it('prefers the trade search, then the poe.ninja page', () => {
    expect(popupLink({ trade: trade('https://trade/x'), quote })).toBe('https://trade/x');
    expect(popupLink({ trade: trade(null), quote })).toBe('https://poe.ninja/x');
    expect(popupLink({ tradeUrl: 'https://trade/unpriced' })).toBe('https://trade/unpriced');
    expect(popupLink({})).toBeNull();
  });
});

describe('startLinkRequests', () => {
  it('opens the link of the open popup once and clears the request', async () => {
    const open = vi.fn(() => Promise.resolve());
    const stop = startLinkRequests(open);
    inspectorStore.dispatch('show', content({ trade: trade('https://trade/x') }));
    const { seq } = inspectorStore.useStore.getState();
    inspectorStore.dispatch('requestLink', seq);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('https://trade/x');
    expect(inspectorStore.useStore.getState().linkRequest).toBeNull();
    // A request for a popup that is gone opens nothing.
    inspectorStore.dispatch('requestLink', seq + 5);
    expect(open).toHaveBeenCalledTimes(1);
    stop();
  });
});
