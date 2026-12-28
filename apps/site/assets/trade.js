// The Trade Manager on the site: the app's layout, texts and states with invented buyers. Whispers
// are read and chat lines are written by the app's own code (logic.js). One click sends one line.
import { parseWhisper, tradeCommands } from './logic.js';
import { price } from './price.js';
import { SALES } from './trade-data.js';
import { historyView } from './trade-history.js';
import { mount, store } from './view.js';

/** A trade goes waiting → invited → here → trading → sold, or ends as kicked or dismissed. */
const STAGES = {
  waiting: 'waiting for your invite',
  invited: 'invited, not here yet',
  here: 'in your hideout',
  trading: 'trade request sent',
};

const fresh = () => ({
  picked: 0,
  stage: SALES.map(() => 'waiting'),
  /** What each buyer paid, once sold: later changes to your price leave it alone. */
  paid: SALES.map(() => null),
  replies: SALES.map(() => null),
  /** Sold trades, latest first. */
  sold: [],
  chat: [],
  filter: 'all',
  tab: 'open',
  overStash: false,
});

export const trades = store(fresh());

/** The buyers with their whisper as the app reads it. */
export function buyers({ paid }, { mine }) {
  return SALES.map((sale, i) => {
    const asked = sale.price ?? `${paid[i] ?? mine} chaos`;
    const whisper = `Hi, I would like to buy your ${sale.item} listed for ${asked} in Standard (stash tab "Sale"; position: left ${sale.left}, top ${sale.top})`;
    const read = parseWhisper(whisper);
    const { amount, currency } = read.price;
    const unit = currency === 'divine' ? 'div' : 'c';
    return {
      ...sale,
      whisper,
      amount,
      currency,
      unit,
      short: `${amount} ${unit}`,
      cell: `left ${read.stash.left}, top ${read.stash.top}`,
    };
  });
}

const current = () => buyers(trades.state, price.state);
export const isOpen = (stage) => stage in STAGES;
export const openTrades = ({ stage }) => SALES.map((_, i) => i).filter((i) => isOpen(stage[i]));

function move(i, stage, line, more) {
  const { state } = trades;
  trades.set({
    stage: state.stage.with(i, stage),
    chat: line ? [...state.chat, line] : state.chat,
    ...more,
  });
}

const you = (text) => ({ text, by: 'you' });
const game = (text) => ({ text: `: ${text}`, by: 'game' });

/** After the last trade the history shows what was earned. */
function finish() {
  const done = () => trades.state.sold.length > 0 && openTrades(trades.state).length === 0;
  if (done()) setTimeout(() => done() && trades.set({ tab: 'history' }), 900);
}

export const actions = {
  invite(i) {
    if (trades.state.stage[i] !== 'waiting') return;
    const { who } = SALES[i];
    move(i, 'invited', you(tradeCommands.invite(who)));
    setTimeout(() => {
      if (trades.state.stage[i] === 'invited') move(i, 'here', game(`${who} has joined the area.`));
    }, 1100);
  },
  trade(i) {
    if (trades.state.stage[i] !== 'here') return;
    move(i, 'trading', you(tradeCommands.trade(SALES[i].who)));
    setTimeout(() => {
      const { stage, paid, sold } = trades.state;
      if (stage[i] !== 'trading') return;
      move(i, 'sold', game('Trade accepted.'), {
        paid: paid.with(i, current()[i].amount),
        sold: [i, ...sold],
      });
      finish();
    }, 1300);
  },
  kick(i) {
    move(i, 'kicked', you(tradeCommands.kick(SALES[i].who)));
    finish();
  },
  dismiss(i) {
    move(i, 'dismissed');
    finish();
  },
};

/** The app's three quick replies; each one is a single whisper. */
export function quickReplies(i, buyer) {
  return [
    ['Sold', `Sorry, ${buyer.item} is already sold.`],
    [
      'Still interested?',
      `Still interested in ${buyer.item} for ${buyer.amount} ${buyer.currency}?`,
    ],
    ['1 min', `One minute please, ${buyer.who}.`],
  ].map(([label, text]) => ({
    label,
    send: () => {
      const { stage, replies } = trades.state;
      move(i, stage[i], you(`@${buyer.who} ${text}`), { replies: replies.with(i, text) });
    },
  }));
}

/** Invite, Trade and Kick, each open only when it makes sense. `next` is the one to press. */
export const buttons = (i, stage) => [
  {
    label: 'Invite',
    off: stage !== 'waiting',
    next: stage === 'waiting',
    go: () => actions.invite(i),
  },
  { label: 'Trade', off: stage !== 'here', next: stage !== 'waiting', go: () => actions.trade(i) },
  { label: 'Kick', off: false, next: false, go: () => actions.kick(i) },
];

function pickedView(i, buyer, state) {
  const stage = state.stage[i];
  return {
    ...buyer,
    where: `tab "Sale", ${buyer.cell}`,
    status: STAGES[stage],
    present: stage === 'here' || stage === 'trading',
    whispered: `whispered ${buyer.clock} ago · Standard`,
    text: state.replies[i] ?? buyer.whisper,
    buttons: buttons(i, stage),
    replies: quickReplies(i, buyer),
    dismiss: () => actions.dismiss(i),
    gridLabel: `Stash tab with the cell lit at ${buyer.cell}`,
    x: (buyer.left - 1) * 40 + 2,
    y: (buyer.top - 1) * 40 + 2,
  };
}

function tradeView(state, asked) {
  const all = buyers(state, asked);
  const open = openTrades(state);
  const shown = state.filter === 'buying' ? [] : open;
  const i = shown.includes(state.picked) ? state.picked : shown[0];
  const filter = (key, label) => ({
    label,
    on: state.filter === key,
    pick: () => trades.set({ filter: key }),
  });
  const tab = (key, label) => ({
    label,
    on: state.tab === key,
    off: state.tab !== key,
    pick: () => trades.set({ tab: key }),
  });
  return {
    open: tab('open', open.length ? `Open · ${open.length}` : 'Open'),
    history: tab('history', 'History'),
    nobodyHere: !state.stage.some((s) => s === 'here' || s === 'trading'),
    filters: [
      filter('all', `All ${open.length}`),
      filter('selling', `Selling ${open.length}`),
      filter('buying', 'Buying 0'),
    ],
    queue: shown.map((k) => ({
      ...all[k],
      status: STAGES[state.stage[k]],
      present: state.stage[k] === 'here' || state.stage[k] === 'trading',
      on: k === i,
      pick: () => trades.set({ picked: k }),
    })),
    hasQueue: shown.length > 0,
    emptyText: open.length
      ? 'No open trades in this filter.'
      : 'No open trades. Whispers appear here as soon as Client.txt shows them.',
    nothing: i === undefined,
    something: i !== undefined,
    picked: i === undefined ? undefined : pickedView(i, all[i], state),
    overStash: state.overStash,
    overStashLabel: state.overStash ? 'Hide the cell over my stash' : 'Show the cell over my stash',
    toggleStash: () => trades.set({ overStash: !state.overStash }),
    left: SALES.map((_, k) => state.stage[k] !== 'sold'),
    chat: state.chat.length
      ? state.chat.slice(-3)
      : [{ text: 'Click Invite. The line it sends to the game shows up here.', by: 'game' }],
    running: state.chat.length === 0 || open.length > 0,
    restart: () => trades.set(fresh()),
    earned: historyView(state.sold.map((k) => all[k])),
  };
}

for (const root of document.querySelectorAll('[data-trade-manager]'))
  mount(root, tradeView, trades, price);
