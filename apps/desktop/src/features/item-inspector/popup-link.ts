// Main window: opens the overlay popup's link (its trade search, or the poe.ninja page of a
// unique) in the browser. One tab per click; the URLs come from the check itself.
import { openExternal } from '@/core/net/main';
import type { PopupContent } from './state';
import { inspectorStore } from './store';

/**
 * The popup's link target: the trade search it ran, else the poe.ninja page of its price, else
 * a trade search for an item poe.ninja doesn't price.
 */
export const popupLink = (p: Pick<PopupContent, 'trade' | 'quote' | 'tradeUrl'>): string | null =>
  p.trade?.tradeUrl ?? p.quote?.ninjaUrl ?? p.tradeUrl ?? null;

/** Takes the overlay's link requests. Returns a disposer. */
export function startLinkRequests(open: (url: string) => Promise<void> = openExternal): () => void {
  return inspectorStore.useStore.subscribe((s, prev) => {
    if (s.linkRequest === null || s.linkRequest === prev.linkRequest) return;
    const popup = s.popup?.seq === s.linkRequest ? s.popup : null;
    inspectorStore.dispatch('takeLinkRequest');
    const url = popup ? popupLink(popup) : null;
    if (url) open(url).catch((e: unknown) => console.error('item popup: open link failed', e));
  });
}
