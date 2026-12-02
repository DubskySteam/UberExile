import {
  parseTradeWhisper,
  type Trade,
  type TradeDirection,
} from '@uberexile/domain/whisper-trade';
import { describe, expect, it, vi } from 'vitest';
import { newIncomingTrades, notifyNewTrades } from './notify';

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
  sounds: { newTrade: 'coins' as const },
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
