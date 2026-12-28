// The live widgets on the game picture: the trades panel shows the same buyers as the Trade
// Manager, the price popup the same ring as the price check.
import { price, searchResult, stacked, tickRows } from './price.js';
import { DIVINE_IN_CHAOS } from './price-data.js';
import { actions, buttons, buyers, openTrades, quickReplies, trades } from './trade.js';
import { mount, store } from './view.js';

const BADGES = { waiting: 'new', invited: 'invited', here: 'in area', trading: 'trading' };
const panel = store({ folded: false, replyingTo: null });

function tradesView(state, asked, { folded, replyingTo }) {
  const all = buyers(state, asked);
  const open = openTrades(state);
  return {
    empty: open.length === 0,
    folded,
    unfolded: !folded,
    fold: () => panel.set({ folded: !folded }),
    count: open.length,
    cards: open.map((i) => {
      const buyer = all[i];
      const stage = state.stage[i];
      const replying = replyingTo === i;
      return {
        ...buyer,
        badge: BADGES[stage],
        calm: stage === 'invited',
        long: `${buyer.amount} ${buyer.currency}`,
        where: `tab "Sale", ${buyer.cell}`,
        buttons: buttons(i, stage),
        replying,
        quiet: !replying,
        toggleReplies: () => panel.set({ replyingTo: replying ? null : i }),
        replies: quickReplies(i, buyer).map((r) => ({
          ...r,
          send: () => {
            r.send();
            panel.set({ replyingTo: null });
          },
        })),
        dismiss: () => actions.dismiss(i),
      };
    }),
  };
}

function popupView(state) {
  const result = searchResult(state);
  const { chaos, divine, min, median, total } = result;
  // Like the app's strip: it starts at 20 when nothing is cheaper.
  const from = min >= 20 ? 20 : 0;
  const step = from ? 10 : 20;
  const at = (v) => `${((v - from) / (60 - from)) * 100}%`;
  const shown = chaos.length + divine.length;
  return {
    matches: `${total} ${total === 1 ? 'match' : 'matches'}`,
    min,
    divine: (min / DIVINE_IN_CHAOS).toFixed(2),
    median,
    listed: shown > 1 ? `First ${shown} listings by asking price` : 'The only listing',
    ticksOnScale: Array.from({ length: (60 - from) / step + 1 }, (_, i) => ({
      at: at(from + i * step),
      label: `${from + i * step} c`,
    })),
    medianAt: at(Math.min(60, median)),
    medianShown: median >= from && median <= 60,
    chaosDots: stacked(chaos).map((d) => ({ at: at(d.price), row: d.row })),
    divineDots: stacked(divine).map((d) => ({ at: d.price === 1 ? '50%' : '78%', row: d.row })),
    picked: state.ticked.filter(Boolean).length,
    mods: tickRows(state),
  };
}

mount(document.getElementById('widget-trades'), tradesView, trades, price, panel);
mount(document.getElementById('widget-price'), popupView, price);
