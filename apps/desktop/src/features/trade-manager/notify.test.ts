import {
  parseTradeWhisper,
  type Trade,
  type TradeDirection,
} from '@uberexile/domain/whisper-trade';
import { describe, expect, it, vi } from 'vitest';
import { newIncomingTrades, notifyNewTrades, notifyTradeMoments, tradeMoments } from './notify';

const REQUEST = parseTradeWhisper(
  'Hi, I would like to buy your Goldrim Leather Cap in Standard',
  'poe1',
);
const trade = (id: string, direction: TradeDirection = 'incoming'): Trade => {
  if (!REQUEST) throw new Error('fixture');
  return {
    id,
    direction,
    player: 'Bob',
    request: REQUEST,
    state: 'new',
    createdAt: 0,
    updatedAt: 0,
    lastWhisper: '',
  };
};
const ON = {
  notify: { sound: true, volume: 0.5, flash: true },
  sounds: {
    newTrade: 'coins' as const,
    buyerArrived: { enabled: true, sound: 'bell' as const },
    tradeDone: { enabled: true, sound: 'fanfare' as const },
  },
};

function fakeAttention() {
  return { play: vi.fn(), flash: vi.fn() };
}

describe('trade notifications', () => {
  it('only genuinely new incoming trades count', () => {
    const a = trade('a');
    expect(newIncomingTrades([], [a])).toEqual([a]);
    expect(newIncomingTrades([a], [{ ...a, state: 'invited' }])).toEqual([]);
    expect(newIncomingTrades([a], [trade('o', 'outgoing'), a])).toEqual([]);
  });

  it('a new incoming trade plays the sound and flashes', () => {
    const att = fakeAttention();
    expect(notifyNewTrades([], [trade('a')], ON, att)).toBe(true);
    expect(att.play).toHaveBeenCalledExactlyOnceWith('coins', 0.5);
    expect(att.flash).toHaveBeenCalledOnce();
  });

  it('no sound for outgoing whispers or merged duplicates', () => {
    const att = fakeAttention();
    const a = trade('a');
    expect(notifyNewTrades([], [trade('o', 'outgoing')], ON, att)).toBe(false);
    expect(notifyNewTrades([a], [{ ...a, lastWhisper: 'again' }], ON, att)).toBe(false);
    expect(att.play).not.toHaveBeenCalled();
    expect(att.flash).not.toHaveBeenCalled();
  });

  it('toggles are respected', () => {
    const att = fakeAttention();
    notifyNewTrades([], [trade('a')], { ...ON, notify: { ...ON.notify, sound: false } }, att);
    expect(att.play).not.toHaveBeenCalled();
    expect(att.flash).toHaveBeenCalledOnce();
    notifyNewTrades([], [trade('b')], { ...ON, notify: { ...ON.notify, flash: false } }, att);
    expect(att.play).toHaveBeenCalledOnce();
    expect(att.flash).toHaveBeenCalledOnce();
  });
});

describe('buyer arrived and trade done sounds', () => {
  const at = (t: Trade, state: Trade['state']): Trade => ({ ...t, state });

  it('a buyer joining from new or invited counts once; a cancelled trade window does not', () => {
    const a = trade('a');
    expect(tradeMoments([a], [at(a, 'in-area')]).arrived).toHaveLength(1);
    expect(tradeMoments([at(a, 'invited')], [at(a, 'in-area')]).arrived).toHaveLength(1);
    expect(tradeMoments([at(a, 'in-area')], [at(a, 'in-area')]).arrived).toHaveLength(0);
    expect(tradeMoments([at(a, 'trading')], [at(a, 'in-area')]).arrived).toHaveLength(0);
    // A trade first seen in this batch is the new-trade sound's job.
    expect(tradeMoments([], [at(a, 'in-area')]).arrived).toHaveLength(0);
  });

  it('outgoing trades and strangers stay silent', () => {
    const o = trade('o', 'outgoing');
    expect(tradeMoments([o], [at(o, 'in-area')])).toEqual({ arrived: [], done: [] });
    expect(tradeMoments([at(o, 'trading')], [at(o, 'done')])).toEqual({ arrived: [], done: [] });
  });

  it('plays the chosen sounds at the shared volume, done winning a tie', () => {
    const a = trade('a');
    const b = trade('b');
    const att = fakeAttention();
    expect(notifyTradeMoments([a], [at(a, 'in-area')], ON, att)).toBe('arrived');
    expect(att.play).toHaveBeenLastCalledWith('bell', 0.5);
    const both = [at(a, 'in-area'), at(b, 'trading')];
    expect(notifyTradeMoments(both, [at(a, 'in-area'), at(b, 'done')], ON, att)).toBe('done');
    expect(att.play).toHaveBeenLastCalledWith('fanfare', 0.5);
    expect(att.flash).not.toHaveBeenCalled();
  });

  it('respects each toggle', () => {
    const a = trade('a');
    const att = fakeAttention();
    const off = {
      ...ON,
      sounds: {
        ...ON.sounds,
        buyerArrived: { ...ON.sounds.buyerArrived, enabled: false },
        tradeDone: { ...ON.sounds.tradeDone, enabled: false },
      },
    };
    expect(notifyTradeMoments([a], [at(a, 'in-area')], off, att)).toBeNull();
    expect(notifyTradeMoments([at(a, 'trading')], [at(a, 'done')], off, att)).toBeNull();
    expect(att.play).not.toHaveBeenCalled();
  });
});
