/** An amount of currency. `currency` is the trade-site id (`chaos`), or the lowercased text when unknown. */
export interface Price {
  amount: number;
  currency: string;
}

/** 1-based stash cell of a listed item. */
export interface StashPosition {
  tab: string;
  left: number;
  top: number;
}

/** A trade request parsed from a whisper (incoming or outgoing). */
export type TradeRequest =
  | {
      kind: 'item';
      /** Full item text as the trade site wrote it (e.g. `Tabula Rasa Simple Robe`). */
      item: string;
      /** null when the item had no listed price. */
      price: Price | null;
      league: string;
      /** null when the whisper had no stash position. */
      stash: StashPosition | null;
      /** Free text after the template. */
      note: string | null;
    }
  | {
      kind: 'bulk';
      want: {
        /** null for the bulk-item variant without an amount. */
        amount: number | null;
        item: string;
        /** Currency id when `item` is a known currency, else null. */
        currency: string | null;
      };
      offer: Price;
      league: string;
      note: string | null;
    };
