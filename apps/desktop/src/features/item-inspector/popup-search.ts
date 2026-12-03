// Main window: runs the overlay popup's "Search again" with the mods ticked there. One trade
// search + one fetch per click; searchRare ignores it while the entry is already loading.
import { appDeps } from './deps';
import { withEnabled } from './popup-mods';
import type { PriceCheckDeps } from './price-check';
import { findInspected } from './recent-items';
import { inspectorStore, searchRare, updatePopup } from './store';

/** Takes the overlay's search requests. Returns a disposer. */
export function startSearchRequests(deps: Pick<PriceCheckDeps, 'rare'> = appDeps): () => void {
  return inspectorStore.useStore.subscribe((s, prev) => {
    const req = s.searchRequest;
    if (req === null || req === prev.searchRequest) return;
    inspectorStore.dispatch('takeSearchRequest');
    const popup = s.popup?.seq === req.seq ? s.popup : null;
    if (!popup) return;
    const entry = popup.checkId ? findInspected(popup.checkId) : undefined;
    if (!entry?.trade) {
      const message = 'This check is no longer in the history. Press the hotkey again.';
      updatePopup(req.seq, { ...popup, status: 'unpriced', message });
      return;
    }
    // A search from the page is running: its result updates the popup when it ends.
    if (entry.status === 'loading') return;
    const rows = withEnabled(entry.trade.rows, req.enabled);
    if (!rows) {
      // The page searched other rows meanwhile: show what the entry has now.
      const { status, trade, message } = entry;
      updatePopup(req.seq, { ...popup, status, trade, message });
      return;
    }
    if (!deps.rare) {
      // The request already set the popup loading; never leave it there.
      const message = 'Trade search is not available right now.';
      updatePopup(req.seq, { ...popup, status: 'error', message });
      return;
    }
    void searchRare(entry.id, { rows, options: entry.trade.options }, deps);
  });
}
