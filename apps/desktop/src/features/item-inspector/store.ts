// Main window only: importing this registers the synced popup store. Real I/O comes from deps.ts.
import { type EscapeHoldDeps, holdEscapeWhileOpen } from '@/core/hotkeys';
import { createSyncedStore } from '@/core/sync';
import { appDeps, lifecycleDeps } from './deps';
import { inspectCopied, itemTitle, type PriceCheckDeps, priceItem } from './price-check';
import { isTradeSearch, priceRare } from './rare-check';
import {
  findInspected,
  recordInspected,
  setNotice,
  updateInspected,
  useInspected,
} from './recent-items';
import { keepLastPrice } from './recheck';
import type { ResultDisplay } from './settings';
import {
  canPrice,
  canRecheck,
  INITIAL_INSPECTOR_STATE,
  INSPECTOR_STORE,
  type InspectorState,
  inspectorReducers,
  type PopupContent,
  type PopupStyle,
  type PopupTrade,
} from './state';

export const inspectorStore = createSyncedStore<InspectorState, typeof inspectorReducers>(
  INSPECTOR_STORE,
  INITIAL_INSPECTOR_STATE,
  inspectorReducers,
);

/** Result for popup `seq`, with the trade-search flag the overlay shows (see PopupContent). */
export function updatePopup(seq: number, content: PopupContent): void {
  const tradeSearch = content.item ? isTradeSearch(content.item) : false;
  inspectorStore.dispatch('update', { seq, content: { ...content, tradeSearch } });
}

/** Check flow deps + where the result goes. */
export interface CheckDeps extends PriceCheckDeps {
  display(): ResultDisplay;
  /** `page-focus`: open the Item Inspector page and bring the main window to the front. */
  reveal(): void;
}

/** Time of the last hotkey check; its own copy/restore must not trigger the clipboard watch. */
let lastHotkeyAt = 0;
export const msSinceHotkeyCheck = () => Date.now() - lastHotkeyAt;

/** `inspect` = show the item only (no HTTP); `price` = show it and look up its price. */
export type CheckMode = 'inspect' | 'price';

/** One hotkey press = one advanced copy of the hovered item, then the popup shows the result. */
export async function checkHovered(
  mode: CheckMode,
  deps: CheckDeps = appDeps,
  /** The popup style for this check (the minimal price hotkey); absent = the setting. */
  style?: PopupStyle,
): Promise<void> {
  lastHotkeyAt = Date.now();
  try {
    // Advanced copy (Ctrl+Alt+C) so the item card can show mod tiers.
    await checkWith(mode, { ...deps, copy: () => deps.copy(true) }, style);
  } finally {
    lastHotkeyAt = Date.now();
  }
}

/** Inspect text the user copied themselves (clipboard watch): no input is sent. */
export function inspectText(
  text: string,
  mode: CheckMode,
  deps: CheckDeps = appDeps,
): Promise<void> {
  return checkWith(mode, { ...deps, copy: async () => text });
}

async function checkWith(mode: CheckMode, deps: CheckDeps, style?: PopupStyle): Promise<void> {
  const display = deps.display();
  if (display !== 'overlay') return checkOnPage(mode, deps, display);
  const game = deps.game();
  inspectorStore.dispatch('show', {
    status: 'loading',
    title: mode === 'price' ? 'Checking price…' : 'Reading item…',
    subtitle: null,
    league: deps.league(game),
    ...(style && { style }),
  });
  const seq = inspectorStore.getState().seq;
  // The callers bind the copy (advanced for hotkeys, fixed text for the clipboard watch), so
  // inspectCopied's `advanced` flag never reaches a real copy here.
  const inspected = await inspectCopied(deps, true);
  // A slower older check still lands in the history, but only the newest one is selected.
  const current = inspectorStore.getState().seq === seq;
  const checkId = recordInspected(inspected, game, Date.now(), current) ?? undefined;
  if (mode === 'inspect' || !checkId) {
    updatePopup(seq, { ...inspected, checkId });
    return;
  }
  await priceEntry(checkId, deps, seq);
}

/** Checks started in `page` / `page-focus` mode; only the newest one is selected. */
let pageChecks = 0;

/** Page display: no popup. The check lands in the history (selected); `page-focus` also reveals the page. */
async function checkOnPage(
  mode: CheckMode,
  deps: CheckDeps,
  display: Exclude<ResultDisplay, 'overlay'>,
): Promise<void> {
  // An older popup from overlay mode must not linger (or keep Esc held).
  closePopup();
  const mine = ++pageChecks;
  const game = deps.game();
  const inspected = await inspectCopied(deps, true);
  const checkId = recordInspected(inspected, game, Date.now(), mine === pageChecks);
  if (!checkId) {
    // Shown on the page next time it is opened; a failed check never takes focus from the game.
    setNotice(inspected.message ?? 'That is not an item.');
    return;
  }
  if (display === 'page-focus') deps.reveal();
  if (mode === 'price') await priceEntry(checkId, deps, null);
}

/**
 * "Check price" for a history entry (page button, or the overlay's request): one poe.ninja
 * lookup, no game input. Ignored while it is already loading or priced. Updates the entry and,
 * if it still shows this check, the popup.
 */
export async function priceInspected(
  checkId: string,
  deps: PriceCheckDeps = appDeps,
): Promise<void> {
  await priceEntry(checkId, deps, null);
}

/**
 * "Re-check" for an entry that already has a poe.ninja price (e.g. a pin from an earlier
 * day): one lookup per click in the current league; ignored while loading.
 */
export async function recheckInspected(
  checkId: string,
  deps: PriceCheckDeps = appDeps,
): Promise<void> {
  await priceEntry(checkId, deps, null, true);
}

// "Check price" (also the retry after an error) always starts from the default rare filters;
// edited rows are searched only via the page's Search button (searchRare).
async function priceEntry(
  checkId: string,
  deps: PriceCheckDeps,
  seq: number | null,
  recheck = false,
): Promise<void> {
  const entry = findInspected(checkId);
  if (!entry || !(canPrice(entry) || (recheck && canRecheck(entry)))) return;
  const popupSeq = () => {
    const p = inspectorStore.getState().popup;
    return p?.checkId === checkId || p?.seq === seq ? (p?.seq ?? null) : null;
  };
  const loading = {
    status: 'loading' as const,
    quote: entry.quote ?? undefined,
    trade: entry.trade ?? undefined,
  };
  updateInspected(checkId, loading);
  const base = { ...itemTitle(entry.item), league: entry.league, item: entry.item, checkId };
  const showSeq = popupSeq();
  if (showSeq !== null) updatePopup(showSeq, { ...base, ...loading });

  const result = await priceItem(entry.item, deps);
  const content = { ...(recheck ? keepLastPrice(entry, result) : result), checkId };
  updateInspected(checkId, content);
  const doneSeq = popupSeq();
  if (doneSeq !== null) updatePopup(doneSeq, content);
}

/**
 * Page "Search" with edited refine rows and options: one trade search + one fetch
 * per click, no game input. Ignored while the entry is loading, so repeated clicks never queue more.
 */
export async function searchRare(
  checkId: string,
  refine: Pick<PopupTrade, 'rows' | 'options'>,
  deps: Pick<PriceCheckDeps, 'rare'> = appDeps,
): Promise<void> {
  const entry = findInspected(checkId);
  if (!entry?.trade || entry.status === 'loading' || !deps.rare) return;
  const trade = { ...entry.trade, ...refine };
  updateInspected(checkId, { status: 'loading', trade });
  const head = { ...itemTitle(entry.item), league: entry.league, item: entry.item, checkId };
  const content = {
    ...(await priceRare(entry.item, entry.league, head, deps.rare, trade)),
    checkId,
  };
  updateInspected(checkId, content);
  const popup = inspectorStore.getState().popup;
  if (popup?.checkId === checkId) updatePopup(popup.seq, content);
}

/** Main window: runs the overlay's "Check price" requests. Returns a disposer. */
export function startPriceRequests(deps: PriceCheckDeps = appDeps): () => void {
  return inspectorStore.useStore.subscribe((s, prev) => {
    if (s.priceRequest === null || s.priceRequest === prev.priceRequest) return;
    const seq = s.priceRequest;
    const popup = s.popup?.seq === seq ? s.popup : null;
    inspectorStore.dispatch('takePriceRequest');
    if (!popup) return;
    const entry = popup.checkId ? findInspected(popup.checkId) : undefined;
    if (popup.checkId && entry && canPrice(entry)) {
      void priceInspected(popup.checkId, deps);
      return;
    }
    // Don't leave the popup loading: the entry left the history, or it is already priced
    // (re-sync from the entry). While the entry is loading, its result updates the popup.
    if (!entry) {
      const message = 'This check is no longer in the history. Press the hotkey again.';
      updatePopup(seq, { ...popup, status: 'unpriced', message });
    } else if (entry.status !== 'loading') {
      const { status, message } = entry;
      updatePopup(seq, { ...popup, status, message, quote: entry.quote ?? undefined });
    }
  });
}

/** Main window: runs the overlay's "Open dashboard". Returns a disposer. */
export function startDashboardRequests(reveal: () => void = appDeps.reveal): () => void {
  return inspectorStore.useStore.subscribe((s, prev) => {
    if (s.dashboardRequest === null || s.dashboardRequest === prev.dashboardRequest) return;
    const checkId = s.popup?.seq === s.dashboardRequest ? s.popup.checkId : undefined;
    inspectorStore.dispatch('takeDashboardRequest');
    // The popup changed since the click: do nothing rather than reveal an unrelated page.
    if (!checkId) return;
    if (findInspected(checkId)) useInspected.setState({ selectedId: checkId });
    closePopup();
    reveal();
  });
}

export const closePopup = () => inspectorStore.dispatch('close');

export interface PopupLifecycleDeps extends EscapeHoldDeps {
  autoCloseMs(): number;
}

/** Esc closes the popup (held only while open + game focused); auto-close timer. Returns a disposer. */
export function startPopupLifecycle(deps: PopupLifecycleDeps = lifecycleDeps): () => void {
  const stopEscape = holdEscapeWhileOpen(
    () => inspectorStore.getState().popup !== null,
    (listener) => inspectorStore.useStore.subscribe(listener),
    closePopup,
    deps,
  );
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stopTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const unsubscribe = inspectorStore.useStore.subscribe((s, prev) => {
    // (Re)start the auto-close timer once a check has a result.
    const settled = s.popup && s.popup.status !== 'loading';
    const changed = s.popup?.seq !== prev.popup?.seq || s.popup?.status !== prev.popup?.status;
    if (!s.popup || !settled) stopTimer();
    else if (settled && changed) {
      stopTimer();
      const ms = deps.autoCloseMs();
      if (ms > 0) timer = setTimeout(closePopup, ms);
    }
  });
  return () => {
    unsubscribe();
    stopTimer();
    stopEscape();
  };
}
