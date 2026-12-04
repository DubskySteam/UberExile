// Synced popup state + pure reducers (no store registration, so the overlay may import it).
import type { ParsedItem } from '@uberexile/domain/item';
import type {
  NinjaType,
  PricePoint,
  TradeFilterRow,
  TradeListing,
  TradePriceSummary,
  TradeSearchOptions,
} from '@uberexile/domain/market';

export const INSPECTOR_STORE = 'item-inspector';

export interface PopupQuote {
  chaos: number;
  divine: number | null;
  listings: number | null;
  confidence: 'high' | 'low';
  /** Stack size; the price is per unit. */
  quantity: number;
  points: PricePoint[];
  /** poe.ninja page of the matched entry; absent for leagues poe.ninja doesn't list. */
  ninjaUrl?: string;
  /** Gems: the price is for this listed level (poe.ninja has no line at the gem's own level). */
  gemLevelUsed?: number;
  /** Overview entry for the longer poe.ninja history; absent without a detailsId. */
  history?: { type: NinjaType; detailsId: string };
}

/** Rare price from the official trade site: the first listings of one search. */
export interface PopupTrade {
  /** Refine rows the search used (mapped mods only). */
  rows: TradeFilterRow[];
  /** Mod lines without a trade stat (shown, not searchable). */
  unmapped: string[];
  /** Search scope: category, optional base / item level / level req. */
  options: TradeSearchOptions;
  total: number;
  /** First listings, cheapest first (at most 10). */
  listings: TradeListing[];
  summary: TradePriceSummary;
  divineChaos: number | null;
  /** Chaos per unit of the currencies these listings ask for (trade ids); absent when unknown. */
  rates?: Record<string, number>;
  /** Trade page with the same search (`?q=`), null for SSF. */
  tradeUrl: string | null;
}

export type CheckStatus = 'loading' | 'inspected' | 'priced' | 'unpriced' | 'error';

/** Popup layout: price, listings, item and links, or one price line and the mods. */
export type PopupStyle = 'full' | 'minimal';

export interface PopupContent {
  /** `inspected` = item shown without a price; `loading` = reading or pricing. */
  status: CheckStatus;
  title: string;
  subtitle: string | null;
  league: string;
  /** The parsed item, once the copy was an item. */
  item?: ParsedItem;
  /** History entry of this check (main window, history.ts). */
  checkId?: string;
  quote?: PopupQuote;
  /** Rare items: trade search result instead of a poe.ninja quote. */
  trade?: PopupTrade;
  /** Why there is no price (unpriced / error). */
  message?: string;
  /** Trade site search for an item poe.ninja has no price for (unpriced only). */
  tradeUrl?: string;
  /**
   * The item is priced by a trade search, not poe.ninja. Set by the main window, so the overlay
   * popup never has to load the market code to work this out.
   */
  tradeSearch?: boolean;
  /** This check's popup style (its own hotkey); absent = the `popupStyle` setting. */
  style?: PopupStyle;
}

/** Popup options from the feature settings, synced so the overlay never reads settings. */
export interface PopupView {
  /** The header moves the popup (setting `dragPopup`). */
  drag: boolean;
  /** The price hotkey as shown to the user ("Ctrl+Shift+D"); null when unbound. */
  priceKey: string | null;
  /** Setting `popupStyle`. */
  style: PopupStyle;
}

/** Popup "Search again" with the mods ticked there (one flag per trade row); the main window runs it. */
export interface SearchRequest {
  seq: number;
  enabled: boolean[];
}

export interface InspectorState {
  popup: (PopupContent & { seq: number }) | null;
  view: PopupView;
  /** Set by the overlay's "Search again"; the main window takes it and searches once. */
  searchRequest: SearchRequest | null;
  /** Seq of a popup whose trade / poe.ninja link was clicked; the main window opens it. */
  linkRequest: number | null;
  seq: number;
  /** Seq of a popup whose "Check price" was clicked in the overlay; the main window runs it. */
  priceRequest: number | null;
  /** Seq of a popup whose "Open dashboard" was clicked in the overlay; the main window runs it. */
  dashboardRequest: number | null;
}

export const INITIAL_INSPECTOR_STATE: InspectorState = {
  popup: null,
  view: { drag: true, priceKey: null, style: 'full' },
  searchRequest: null,
  seq: 0,
  priceRequest: null,
  dashboardRequest: null,
  linkRequest: null,
};

/** A check with an item can be priced (again, after an error) from the popup or the page. */
export const canPrice = (c: Pick<PopupContent, 'status' | 'item'>): boolean =>
  !!c.item && (c.status === 'inspected' || c.status === 'error');

/** True when a poe.ninja price can be looked up again (pins, page "Re-check"; one request per click). */
export const canRecheck = (c: {
  status: CheckStatus;
  item?: ParsedItem | null;
  quote?: PopupQuote | null;
}): boolean => !!c.item && c.status === 'priced' && !!c.quote;

export const inspectorReducers = {
  /** Main window: the popup options changed in settings. */
  setView: (s: InspectorState, view: PopupView): InspectorState =>
    s.view.drag === view.drag && s.view.priceKey === view.priceKey && s.view.style === view.style
      ? s
      : { ...s, view },
  /** A new check starts (replaces any open popup). */
  show: (s: InspectorState, content: PopupContent): InspectorState => {
    const seq = s.seq + 1;
    return { ...s, seq, popup: { ...content, seq } };
  },
  /** Result for check `seq`; ignored if a newer check started or the popup was closed. */
  update: (s: InspectorState, res: { seq: number; content: PopupContent }): InspectorState =>
    s.popup?.seq === res.seq
      ? {
          ...s,
          // The style was chosen by the hotkey that opened the popup; results keep it.
          popup: { ...res.content, style: res.content.style ?? s.popup.style, seq: res.seq },
        }
      : s,
  close: (s: InspectorState): InspectorState => (s.popup ? { ...s, popup: null } : s),
  /** Overlay "Check price": only for the open popup and only once (repeat clicks are ignored). */
  requestPrice: (s: InspectorState, seq: number): InspectorState =>
    s.popup?.seq === seq && canPrice(s.popup)
      ? { ...s, popup: { ...s.popup, status: 'loading' }, priceRequest: seq }
      : s,
  /** The main window picked up the request. */
  takePriceRequest: (s: InspectorState): InspectorState =>
    s.priceRequest === null ? s : { ...s, priceRequest: null },
  /**
   * Overlay "Search again": only for the open popup with a trade result, never while it loads,
   * and only with one flag per row. Repeat clicks while it runs are ignored.
   */
  requestSearch: (s: InspectorState, req: SearchRequest): InspectorState => {
    const p = s.popup;
    if (!p?.trade || p.seq !== req.seq || p.status === 'loading') return s;
    if (req.enabled.length !== p.trade.rows.length) return s;
    return { ...s, popup: { ...p, status: 'loading' }, searchRequest: req };
  },
  /** The main window picked up the search request. */
  takeSearchRequest: (s: InspectorState): InspectorState =>
    s.searchRequest === null ? s : { ...s, searchRequest: null },
  /** Overlay link (trade search or poe.ninja page): only for the open popup. */
  requestLink: (s: InspectorState, seq: number): InspectorState =>
    s.popup?.seq === seq ? { ...s, linkRequest: seq } : s,
  takeLinkRequest: (s: InspectorState): InspectorState =>
    s.linkRequest === null ? s : { ...s, linkRequest: null },
  /** Overlay "Open dashboard": only for the open popup. */
  requestDashboard: (s: InspectorState, seq: number): InspectorState =>
    s.popup?.seq === seq ? { ...s, dashboardRequest: seq } : s,
  takeDashboardRequest: (s: InspectorState): InspectorState =>
    s.dashboardRequest === null ? s : { ...s, dashboardRequest: null },
};
