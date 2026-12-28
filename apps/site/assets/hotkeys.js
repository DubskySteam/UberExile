// Hotkeys on the site: press a key and its line lands in a chat window. Your own line is checked by
// the app's own rules for custom commands. One press sends one line.
import { customCommandProblem } from './logic.js';
import { tabs } from './tabs.js';
import { mount, store } from './view.js';

/** The game's chat channels by the first character of a line. */
const CHANNELS = {
  '%': ['party', 'Party'],
  $: ['trade', 'Trade'],
  '&': ['guild', 'Guild'],
  '#': ['global', 'Global'],
  '@': ['whisper', 'Whisper'],
  '/': ['command', 'Command'],
};

/** What you could be doing: the keys for it, and what others just wrote. */
const SCENES = [
  {
    keys: [
      ['F8', '%TP ready. Pls stay in my AoE'],
      ['F9', '%Next one in 1 min. Stay in party pls'],
      ['F10', '%That was the last one. Thanks all!'],
    ],
    chat: [
      ['%GuildBuyer', 'ready'],
      ['%LateNightExile', 'here, one sec'],
      ['%QuietBuyer', 'r'],
    ],
  },
  {
    keys: [
      ['F8', '%Portal is up'],
      ['F9', '%Boss down, grab your loot'],
      ['F10', '%Last map, then I am off'],
    ],
    chat: [
      ['%OrbTrader', 'back from stash'],
      ['%MapRunner', 'next one?'],
    ],
  },
  {
    keys: [
      ['F8', '$WTS 5-way carry, 2 spots left, whisper me'],
      ['F9', '&Two spots left, guild goes first'],
      ['F10', '#Looking for one more, whisper me'],
    ],
    chat: [
      ['$BeltCollector', 'WTB 40 maps, whisper me'],
      ['&OrbTrader', 'anyone running 5-ways?'],
    ],
  },
  {
    keys: [
      ['F6', '/hideout'],
      ['F7', '/exit'],
      ['F8', '/kingsmarch'],
    ],
    chat: [],
  },
];

const CHAT_LINES = 9;

const hotkeys = store({ scene: 0, sent: [], pressed: null, own: '%brb 2 min' });

const said = (who, text) => ({ who: `${who}:`, text, channel: CHANNELS[who[0]][0] });

/** A line as the chat shows it after you sent it. */
function sentLine(typed) {
  const line = typed.trim();
  if (line[0] === '/') return { who: 'You send', text: line, channel: 'command' };
  if (line[0] === '@') {
    const cut = line.indexOf(' ');
    return { who: `@To ${line.slice(1, cut)}:`, text: line.slice(cut + 1), channel: 'whisper' };
  }
  return said(`${line[0]}Exile`, line.slice(1).trim());
}

const press = (key, line) =>
  hotkeys.set({ sent: [...hotkeys.state.sent, sentLine(line)].slice(-CHAT_LINES), pressed: key });

function hotkeysView({ scene, sent, pressed, own }) {
  const { keys, chat } = SCENES[scene];
  const problem = customCommandProblem(own);
  const first = keys[0][0];
  const hint = {
    who: '',
    text: chat.length
      ? `Press ${first} to answer.`
      : 'Press a key. The line it sends shows up here.',
    channel: 'hint',
  };
  const lines = [...chat.map(([who, text]) => said(who, text)), ...sent].slice(-CHAT_LINES);
  return {
    keys: keys.map(([key, line]) => {
      const [channel, channelName] = CHANNELS[line[0]];
      return {
        key,
        line,
        channel,
        channelName,
        state: pressed === key ? 'pressed' : !pressed && key === first ? 'next' : null,
        press: () => press(key, line),
      };
    }),
    own,
    write: (event) => hotkeys.set({ own: event.target.value }),
    refused: Boolean(problem),
    verdict: problem ?? 'Fine. One press sends exactly this, once.',
    pressOwn: (event) => {
      event.preventDefault();
      if (!problem) press('F11', own);
    },
    chat: sent.length ? lines : [...lines, hint],
  };
}

const root = document.getElementById('hotkeys');
mount(root, hotkeysView, hotkeys);
tabs(root?.querySelector('[role="tablist"]'), (scene) =>
  hotkeys.set({ scene, sent: [], pressed: null }),
);
