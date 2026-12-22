import type { GameId } from '@uberexile/domain';
import type { LogEvent, ParsedLogEvent } from '@uberexile/domain/log';
import { parseTradeWhisper } from '@uberexile/domain/whisper-trade';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeatureContext } from '@/core/feature';
import { createLedgerStore } from './ledger-store';
import { DEFAULT_TRADE_SETTINGS } from './settings';
import { INITIAL_TRADE_STATE } from './state';
import { activateTrades, type TradeDeps, tradeStore } from './store';

const play = vi.fn();

function fakeDeps(now: () => number = Date.now): TradeDeps {
  return {
    settings: () => DEFAULT_TRADE_SETTINGS,
    subscribeSettings: () => () => {},
    ownName: () => '',
    now,
    sendChat: async () => {},
    attention: { play, flash: () => {} },
  };
}

const ledger = () => createLedgerStore({ read: async () => undefined, write: async () => {} });

type Handler = (e: ParsedLogEvent) => void;

function fakeContext(game: GameId = 'poe1') {
  const handlers = new Map<string, Set<Handler>>();
  const ctx: FeatureContext = {
    getGame: () => game,
    onLogEvent: (type, handler) => {
      const set = handlers.get(type) ?? new Set<Handler>();
      set.add(handler as Handler);
      handlers.set(type, set);
      return () => set.delete(handler as Handler);
    },
    onLogLines: () => () => {},
  };
  const emit = (event: LogEvent) => {
    const line = { timestamp: '', uptimeMs: 0, hash: '', level: 'INFO', pid: 1, message: '' };
    for (const h of handlers.get(event.type) ?? []) h({ line, event });
  };
  return { ctx, emit, count: () => [...handlers.values()].reduce((n, s) => n + s.size, 0) };
}

const WHISPER =
  'Hi, I would like to buy your Goldrim Leather Cap listed for 1 chaos in Standard (stash tab "~price"; position: left 3, top 2)';

describe('trade-manager store', () => {
  beforeEach(() => tradeStore.useStore.setState(INITIAL_TRADE_STATE, true));

  it('log events drive a trade from whisper to done', () => {
    const { ctx, emit } = fakeContext();
    const stop = activateTrades(
      ctx,
      fakeDeps(() => 42),
      ledger(),
    );
    emit({ type: 'whisper.received', player: 'Bob', guild: null, text: WHISPER });
    emit({ type: 'area.player-joined', player: 'Bob' });
    emit({ type: 'trade.accepted' });
    stop();
    const [trade] = tradeStore.getState().trades;
    expect(trade).toMatchObject({ player: 'Bob', state: 'done', createdAt: 42 });
  });

  it('with purchases off, our trade whispers start no trade; selling still works', () => {
    const { ctx, emit } = fakeContext();
    const deps = {
      ...fakeDeps(),
      settings: () => ({ ...DEFAULT_TRADE_SETTINGS, trackPurchases: false }),
    };
    const stop = activateTrades(ctx, deps, ledger());
    emit({ type: 'whisper.sent', player: 'Seller', guild: null, text: WHISPER });
    emit({ type: 'whisper.received', player: 'Bob', guild: null, text: WHISPER });
    emit({ type: 'whisper.sent', player: 'Bob', guild: null, text: 'one moment' });
    stop();
    expect(tradeStore.getState().trades.map((t) => [t.player, t.direction, t.lastWhisper])).toEqual(
      [['Bob', 'incoming', 'one moment']],
    );
  });

  it('mirrors the overlay limit and filter from settings, also when they change', () => {
    const { ctx } = fakeContext();
    let listener: ((s: typeof DEFAULT_TRADE_SETTINGS) => void) | undefined;
    const deps: TradeDeps = {
      ...fakeDeps(),
      settings: () => ({ ...DEFAULT_TRADE_SETTINGS, overlayTrades: 3 }),
      subscribeSettings: (l) => {
        listener = l;
        return () => {};
      },
    };
    const stop = activateTrades(ctx, deps, ledger());
    expect(tradeStore.getState().overlayTrades).toBe(3);
    expect(tradeStore.getState().overlayFilter).toBe('all');
    listener?.({ ...DEFAULT_TRADE_SETTINGS, overlayTrades: 8, overlayFilter: 'buying' });
    expect(tradeStore.getState().overlayTrades).toBe(8);
    expect(tradeStore.getState().overlayFilter).toBe('buying');
    stop();
  });

  it('a new incoming whisper plays the chime once; a duplicate does not', () => {
    const { ctx, emit } = fakeContext();
    const stop = activateTrades(ctx, fakeDeps(), ledger());
    play.mockClear();
    emit({ type: 'whisper.received', player: 'Bob', guild: null, text: WHISPER });
    emit({ type: 'whisper.received', player: 'Bob', guild: null, text: WHISPER });
    emit({ type: 'whisper.sent', player: 'Bob', guild: null, text: WHISPER });
    stop();
    expect(play).toHaveBeenCalledExactlyOnceWith('chime', 0.6);
  });

  it('the disposer unsubscribes every handler', () => {
    const { ctx, emit, count } = fakeContext();
    const stop = activateTrades(ctx, fakeDeps(), ledger());
    expect(count()).toBe(6);
    stop();
    expect(count()).toBe(0);
    emit({ type: 'whisper.received', player: 'Bob', guild: null, text: WHISPER });
    expect(tradeStore.getState().trades).toHaveLength(0);
  });

  it('user actions go through the same reducer', () => {
    const { ctx, emit } = fakeContext();
    const stop = activateTrades(ctx, fakeDeps(), ledger());
    emit({ type: 'whisper.received', player: 'Bob', guild: null, text: WHISPER });
    stop();
    const id = tradeStore.getState().trades[0]?.id ?? '';
    tradeStore.dispatch('input', { type: 'invited', id, at: 1 });
    expect(tradeStore.getState().trades[0]?.state).toBe('invited');
  });

  it('"Leave" kicks the character named for the running game', async () => {
    const { ctx } = fakeContext('poe2');
    const sent: string[] = [];
    const deps: TradeDeps = {
      ...fakeDeps(),
      ownName: (game) => (game === 'poe2' ? 'Two_Char' : 'One_Char'),
      sendChat: async (cmd) => {
        sent.push(cmd);
      },
    };
    const stop = activateTrades(ctx, deps, ledger());
    tradeStore.dispatch('input', {
      type: 'whisper',
      direction: 'outgoing',
      player: 'Seller_X',
      text: WHISPER,
      request: parseTradeWhisper(WHISPER, 'poe2'),
      at: 1,
    });
    const id = tradeStore.getState().trades[0]?.id ?? '';
    tradeStore.dispatch('request', { tradeId: id, action: 'leave' });
    await new Promise((r) => setTimeout(r, 0));
    stop();
    expect(sent).toEqual(['/kick Two_Char']);
  });
});
