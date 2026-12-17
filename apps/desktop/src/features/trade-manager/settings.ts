import { z } from 'zod';
import { DEFAULT_SOUND, SOUND_IDS } from '@/core/notify';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { TRADE_FILTERS } from './format';
import { ID } from './id';
import { OVERLAY_TRADES } from './state';

// Persisted under `features.trade-manager`. Edited in SettingsPanel / TemplateSettings; the
// overlay panel options on the Overlays page (WidgetSettings).
// Templates may use {item}, {price} and {player}. The character name for "Leave" is the app
// setting `characterNames`; an older stored `characterName` here is ignored.

const replySchema = z.object({
  id: z.string(),
  label: z.string().max(40),
  text: z.string().max(200),
});
export const MAX_REPLIES = 10;

const eventSound = z.object({ enabled: z.boolean(), sound: z.enum(SOUND_IDS) });

const schema = z.object({
  /** Trade whispers we send become purchases (outgoing trades); off = only selling is tracked. */
  trackPurchases: z.boolean(),
  thanksTemplate: z.string().max(200),
  replies: z.array(replySchema).max(MAX_REPLIES),
  /** New incoming trade. */
  notify: z.object({
    sound: z.boolean(),
    /** 0..1 */
    volume: z.number().min(0).max(1),
    flash: z.boolean(),
  }),
  /** Which sound plays for each event (top-level, so older settings just get the defaults). */
  sounds: z.object({
    newTrade: z.enum(SOUND_IDS),
    /** The buyer of an open incoming trade joins your area. */
    buyerArrived: eventSound,
    /** An incoming trade is accepted. */
    tradeDone: eventSound,
  }),
  /** Page tab; remembered across restarts. */
  pageTab: z.enum(['open', 'history']),
  /** Open tab: all / selling / buying. */
  openFilter: z.enum(TRADE_FILTERS),
  /** Most trade cards in the overlay panel; the rest wait in the main window. */
  overlayTrades: z.number().int().min(OVERLAY_TRADES.min).max(OVERLAY_TRADES.max),
  /** Overlay panel: all trades, only selling (incoming) or only buying (outgoing). */
  overlayFilter: z.enum(TRADE_FILTERS),
});
export type TradePageTab = TradeSettings['pageTab'];
export type TradeSettings = z.infer<typeof schema>;

export const DEFAULT_TRADE_SETTINGS: TradeSettings = {
  trackPurchases: false,
  notify: { sound: true, volume: 0.6, flash: true },
  sounds: {
    newTrade: DEFAULT_SOUND,
    buyerArrived: { enabled: true, sound: 'bell' },
    tradeDone: { enabled: false, sound: 'coins' },
  },
  pageTab: 'open',
  openFilter: 'all',
  overlayTrades: OVERLAY_TRADES.default,
  overlayFilter: 'all',
  thanksTemplate: 'Thanks, good luck!',
  replies: [
    { id: 'sold', label: 'Sold', text: 'Sorry, {item} is already sold.' },
    {
      id: 'interested',
      label: 'Still interested?',
      text: 'Still interested in {item} for {price}?',
    },
    { id: 'one-min', label: '1 min', text: 'One minute please, {player}.' },
  ],
};

export const tradeSettings: FeatureSettingsDefinition<TradeSettings> = {
  schema,
  defaults: DEFAULT_TRADE_SETTINGS,
  version: 1,
};

export const tradeSettingsOwner = { id: ID, settings: tradeSettings };
