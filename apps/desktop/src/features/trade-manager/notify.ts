// Sound + taskbar flash when a NEW incoming trade appears, and optional sounds when its buyer
// arrives or it is done. Merged duplicate whispers and outgoing trades stay silent.
import type { Trade } from '@uberexile/domain/whisper-trade';
import type { SoundId } from '@/core/notify';
import type { TradeSettings } from './settings';

/** Incoming trades in `next` that weren't in `prev`. */
export function newIncomingTrades(prev: readonly Trade[], next: readonly Trade[]): Trade[] {
  if (prev === next) return [];
  const known = new Set(prev.map((t) => t.id));
  return next.filter((t) => t.direction === 'incoming' && !known.has(t.id));
}

/** Incoming trades whose buyer just joined your area, and incoming trades that just finished. */
export function tradeMoments(
  prev: readonly Trade[],
  next: readonly Trade[],
): { arrived: Trade[]; done: Trade[] } {
  if (prev === next) return { arrived: [], done: [] };
  const before = new Map(prev.map((t) => [t.id, t.state]));
  const arrived: Trade[] = [];
  const done: Trade[] = [];
  for (const t of next) {
    const was = before.get(t.id);
    if (t.direction !== 'incoming' || was === undefined || was === t.state) continue;
    // A cancelled trade window returns to 'in-area' from 'trading': not an arrival.
    if (t.state === 'in-area' && (was === 'new' || was === 'invited')) arrived.push(t);
    if (t.state === 'done') done.push(t);
  }
  return { arrived, done };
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

/** One sound per batch for a buyer arriving or a trade finishing; "done" wins if both happen. */
export function notifyTradeMoments(
  prev: readonly Trade[],
  next: readonly Trade[],
  settings: Pick<TradeSettings, 'notify' | 'sounds'>,
  attention: Attention,
): 'arrived' | 'done' | null {
  const { arrived, done } = tradeMoments(prev, next);
  const { buyerArrived, tradeDone } = settings.sounds;
  const volume = settings.notify.volume;
  if (done.length > 0 && tradeDone.enabled) {
    attention.play(tradeDone.sound, volume);
    return 'done';
  }
  if (arrived.length > 0 && buyerArrived.enabled) {
    attention.play(buyerArrived.sound, volume);
    return 'arrived';
  }
  return null;
}
