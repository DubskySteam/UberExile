import type { ChatCommand } from '@uberexile/domain/chat';
import { parseTradeWhisper, type TradeDirection } from '@uberexile/domain/whisper-trade';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEND_TIMEOUT_MS, startTradeSender } from './sender';
import { DEFAULT_TRADE_SETTINGS, type TradeSettings } from './settings';
import { INITIAL_TRADE_STATE } from './state';
import { tradeStore } from './store';
import { visibleActions } from './ui/widgets/TradeActions';

const WHISPER =
  'Hi, I would like to buy your Goldrim Leather Cap listed for 1 chaos in Standard (stash tab "~price"; position: left 3, top 2)';

function addTrade(player = 'Some_Buyer', direction: TradeDirection = 'incoming'): string {
  tradeStore.dispatch('input', {
    type: 'whisper',
    direction,
    player,
    text: WHISPER,
    request: parseTradeWhisper(WHISPER, 'poe1'),
    at: 1,
  });
  return tradeStore.getState().trades[0]?.id ?? '';
}

/** sendChat fake that resolves only when the test says so. */
function controlledSend() {
  const sent: string[] = [];
  const pending: (() => void)[] = [];
  const send = vi.fn((cmd: ChatCommand) => {
    sent.push(cmd);
    return new Promise<void>((resolve) => pending.push(resolve));
  });
  const flush = async () => {
    for (const r of pending.splice(0)) r();
    await new Promise((r) => setTimeout(r, 0));
  };
  return { sent, send, flush };
}

function start(settings: Partial<TradeSettings> = {}, ownName = '') {
  const ctl = controlledSend();
  const stop = startTradeSender(tradeStore, {
    settings: () => ({ ...DEFAULT_TRADE_SETTINGS, ...settings }),
    ownName: () => ownName,
    now: () => 99,
    sendChat: ctl.send,
  });
  return { ...ctl, stop };
}

describe('trade sender', () => {
  beforeEach(() => {
    tradeStore.useStore.setState(INITIAL_TRADE_STATE, true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('one click sends exactly one command and records the state change', async () => {
    const id = addTrade();
    const { sent, flush, stop } = start();
    tradeStore.dispatch('request', { tradeId: id, action: 'invite' });
    expect(tradeStore.getState().pending).not.toBeNull();
    await flush();
    stop();
    expect(sent).toEqual(['/invite Some_Buyer']);
    expect(tradeStore.getState().pending).toBeNull();
    expect(tradeStore.getState().trades[0]).toMatchObject({ state: 'invited', updatedAt: 99 });
  });

  it('a second click while a send is in flight is ignored (no queue)', async () => {
    const id = addTrade();
    const { sent, flush, stop } = start();
    tradeStore.dispatch('request', { tradeId: id, action: 'invite' });
    tradeStore.dispatch('request', { tradeId: id, action: 'trade' });
    tradeStore.dispatch('request', { tradeId: id, action: 'kick' });
    await flush();
    await flush();
    stop();
    expect(sent).toEqual(['/invite Some_Buyer']);
  });

  it('unrelated store changes never send anything', async () => {
    addTrade();
    const { sent, flush, stop } = start();
    addTrade('Other_Buyer');
    tradeStore.dispatch('setReplies', [{ id: 'x', label: 'x' }]);
    await flush();
    stop();
    expect(sent).toEqual([]);
  });

  it('reply fills the chosen template', async () => {
    const id = addTrade();
    const { sent, flush, stop } = start();
    tradeStore.dispatch('request', { tradeId: id, action: 'reply', replyId: 'interested' });
    await flush();
    stop();
    expect(sent).toEqual(['@Some_Buyer Still interested in Goldrim Leather Cap for 1 chaos?']);
  });

  it('thanks then leave: two clicks, two commands, the button switches', async () => {
    const id = addTrade('Seller_X', 'outgoing');
    const trade = () => {
      const t = tradeStore.getState().trades[0];
      if (!t) throw new Error('no trade');
      return t;
    };
    const { sent, flush, stop } = start({}, ' My_Char ');
    expect(visibleActions(trade(), tradeStore.getState().thanked)).toContain('thanks');
    tradeStore.dispatch('request', { tradeId: id, action: 'thanks' });
    await flush();
    expect(visibleActions(trade(), tradeStore.getState().thanked)).toEqual([
      'hideout',
      'trade',
      'leave',
    ]);
    tradeStore.dispatch('request', { tradeId: id, action: 'leave' });
    await flush();
    stop();
    expect(sent).toEqual(['@Seller_X Thanks, good luck!', '/kick My_Char']);
  });

  it('errors are shown on the card and free the buttons; nothing is sent', async () => {
    const id = addTrade('Bad Name');
    const { sent, flush, stop } = start();
    tradeStore.dispatch('request', { tradeId: id, action: 'invite' });
    await flush();
    tradeStore.dispatch('request', { tradeId: addTrade('Seller_X', 'outgoing'), action: 'leave' });
    await flush();
    stop();
    expect(sent).toEqual([]);
    expect(tradeStore.getState().pending).toBeNull();
    expect(tradeStore.getState().error?.message).toMatch(/character name/);
  });

  it('starting a second sender replaces the first: still one command per click', async () => {
    const id = addTrade();
    const a = start();
    const b = start();
    tradeStore.dispatch('request', { tradeId: id, action: 'invite' });
    await b.flush();
    a.stop();
    b.stop();
    expect(a.sent).toEqual([]);
    expect(b.sent).toEqual(['/invite Some_Buyer']);
  });

  it('a send without answer times out: buttons free again, nothing resent', async () => {
    vi.useFakeTimers();
    try {
      const id = addTrade();
      const { sent, stop } = start();
      tradeStore.dispatch('request', { tradeId: id, action: 'invite' });
      vi.advanceTimersByTime(SEND_TIMEOUT_MS);
      stop();
      expect(sent).toEqual(['/invite Some_Buyer']);
      expect(tradeStore.getState().pending).toBeNull();
      expect(tradeStore.getState().error?.message).toMatch(/no answer/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a failing send settles with the error', async () => {
    const id = addTrade();
    const stop = startTradeSender(tradeStore, {
      settings: () => DEFAULT_TRADE_SETTINGS,
      ownName: () => '',
      now: () => 1,
      sendChat: () => Promise.reject({ kind: 'GameUnavailable', message: 'game not running' }),
    });
    tradeStore.dispatch('request', { tradeId: id, action: 'invite' });
    await new Promise((r) => setTimeout(r, 0));
    stop();
    expect(tradeStore.getState().error).toEqual({ tradeId: id, message: 'game not running' });
    expect(tradeStore.getState().trades[0]?.state).toBe('new');
  });
});
