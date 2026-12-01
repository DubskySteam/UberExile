import { z } from 'zod';
import type { FeatureSettingsDefinition } from '@/core/settings';
import { ID } from './id';

// Persisted under `features.trade-manager`. Edited in SettingsPanel / TemplateSettings.
// Templates may use {item}, {price} and {player}. The character name for "Leave" is the app
// setting `characterName`; an older stored `characterName` here is ignored.

const replySchema = z.object({
  id: z.string(),
  label: z.string().max(40),
  text: z.string().max(200),
});
export const MAX_REPLIES = 10;

const schema = z.object({
  thanksTemplate: z.string().max(200),
  replies: z.array(replySchema).max(MAX_REPLIES),
  /** New incoming trade. */
  notify: z.object({
    sound: z.boolean(),
    /** 0..1 */
    volume: z.number().min(0).max(1),
    flash: z.boolean(),
  }),
});
export type TradeSettings = z.infer<typeof schema>;

export const DEFAULT_TRADE_SETTINGS: TradeSettings = {
  notify: { sound: true, volume: 0.6, flash: true },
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
