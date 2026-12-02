// Sound + taskbar flash when a NEW incoming trade appears. Merged duplicate whispers, outgoing
// trades and state changes stay silent.
import type { Trade } from '@uberexile/domain/whisper-trade';
import type { SoundId } from '@/core/notify';
import type { TradeSettings } from './settings';

/** Incoming trades in `next` that weren't in `prev`. */
export function newIncomingTrades(prev: readonly Trade[], next: readonly Trade[]): Trade[] {
  if (prev === next) return [];
  const known = new Set(prev.map((t) => t.id));
  return next.filter((t) => t.direction === 'incoming' && !known.has(t.id));
}

export interface Attention {
  play(sound: SoundId, volume: number): void;
  flash(): void;
}

/** Notify once per batch of new incoming trades, per the current settings. */
export function notifyNewTrades(
  prev: readonly Trade[],
  next: readonly Trade[],
  settings: Pick<TradeSettings, 'notify' | 'sounds'>,
  attention: Attention,
): boolean {
  if (newIncomingTrades(prev, next).length === 0) return false;
  const { notify, sounds } = settings;
  if (notify.sound) attention.play(sounds.newTrade, notify.volume);
  if (notify.flash) attention.flash();
  return true;
}
