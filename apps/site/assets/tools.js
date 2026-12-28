// The three tools at the top of the home page, running on the app's own logic (logic.js).
import {
  mapModText,
  mapSearch,
  nameLength,
  socketMethods,
  stashName,
  stashThemes,
} from './logic.js';
import { tabs } from './tabs.js';
import { MAPS, MODS, PRESETS } from './tools-data.js';
import { mount, store } from './view.js';

const SEARCH_MAX = 250;

/** Does the game's search box light up an item with this text? Terms are AND, `!` means not. */
function lights(query, text) {
  return (query.match(/"[^"]*"|\S+/g) ?? []).every((term) => {
    const plain = term.replaceAll('"', '');
    const not = plain.startsWith('!');
    return new RegExp(not ? plain.slice(1) : plain, 'i').test(text) !== not;
  });
}

const map = store({ picks: PRESETS[0].picks, quantity: PRESETS[0].quantity, copied: false });

function mapView({ picks, quantity, copied }) {
  const having = (pick) => MODS.filter((m) => picks[m.id] === pick).map((m) => m.id);
  const search = mapSearch({
    avoid: having('avoid'),
    want: having('want'),
    minQuantity: quantity,
  });
  const maps = MAPS.map((m) => {
    const lit = search.query === '' || lights(search.query, itemText(m));
    const blocked = MODS.find((mod) => picks[mod.id] === 'avoid' && m.mods.includes(mod.id));
    const reason = blocked?.short ?? (m.quantity < quantity ? 'low quantity' : 'nothing you want');
    return { name: m.name, quantity: `${m.quantity}%`, lit, why: lit ? 'fits' : reason };
  });
  return {
    segments: search.query
      ? search.segments
      : [{ text: 'Set a mod and the search appears here.', kind: 'mark' }],
    length: search.length,
    fill: `${Math.min(100, (search.length / SEARCH_MAX) * 100)}%`,
    copyLabel: copied ? 'Copied' : 'Copy',
    copy: () => {
      navigator.clipboard?.writeText(search.query).catch(() => {});
      map.set({ copied: true });
    },
    presets: PRESETS.map((p) => ({
      label: p.label,
      pick: () => map.set({ picks: p.picks, quantity: p.quantity, copied: false }),
    })),
    mods: MODS.map((mod) => {
      const pick = picks[mod.id];
      const set = (value) => () => map.set({ picks: { ...picks, [mod.id]: value }, copied: false });
      return {
        label: mapModText(mod.id),
        want: pick ?? 'either',
        avoid: pick === 'avoid',
        either: !pick,
        wanted: pick === 'want',
        setAvoid: set('avoid'),
        setEither: set(undefined),
        setWanted: set('want'),
      };
    }),
    maps,
    fits: maps.filter((m) => m.lit).length,
  };
}

/** A map's item text, as far as the search reads it. */
function itemText(m) {
  const mods = m.mods.map((id) => mapModText(id).replaceAll('#', '30'));
  return [`Item Quantity: +${m.quantity}% (augmented)`, ...mods].join('\n');
}

const CHEST = { requirements: { str: 0, dex: 155, int: 62 }, sockets: 5 };
const COLOURS = ['red', 'green', 'blue'];
const socketStore = store({ red: 1, green: 3, blue: 1 });

const orbs = (n) => {
  if (!Number.isFinite(n)) return 'never';
  return n < 100 ? n.toFixed(1) : Math.round(n).toLocaleString('en');
};

function socketsView(wanted) {
  const methods = socketMethods(CHEST.requirements, CHEST.sockets, wanted);
  const [best] = methods;
  const total = COLOURS.reduce((n, c) => n + wanted[c], 0);
  const gems = COLOURS.flatMap((c) => Array(wanted[c]).fill(`var(--socket-${c[0]})`));
  return {
    average: orbs(best.expectedCost),
    best:
      best.id === 'chromatic'
        ? 'Chromatic Orbs by hand are cheapest.'
        : `Cheapest on the bench: ${best.label.toLowerCase()}.`,
    odds: [
      ['half the time', best.half],
      ['9 in 10', best.nine],
      ['99 in 100', best.most],
    ].map(([label, n]) => ({
      label,
      orbs: Number.isFinite(n) ? n.toLocaleString('en') : 'never',
      fill: `${Math.min(100, (n / best.most) * 100) || 0}%`,
    })),
    socket: Array.from({ length: CHEST.sockets }, (_, i) => gems[i] ?? 'var(--border)'),
    colours: COLOURS.map((name) => ({
      name,
      count: wanted[name],
      fewer: `Fewer ${name} sockets`,
      more: `More ${name} sockets`,
      down: () => wanted[name] > 0 && socketStore.set({ [name]: wanted[name] - 1 }),
      up: () => total < CHEST.sockets && socketStore.set({ [name]: wanted[name] + 1 }),
    })),
    methods: methods.slice(0, 8).map((m) => ({ label: m.label, orbs: orbs(m.expectedCost) })),
  };
}

const TABS = ['Maps', 'Sale', 'Uniques', 'Essences', 'Gems', 'Dump'];
const stash = store({ typed: 'Currency', theme: 0 });

function stashView({ typed, theme }) {
  const picked = stashThemes[theme];
  const name = stashName(typed || ' ', picked);
  return {
    typed,
    type: (event) => stash.set({ typed: event.target.value }),
    name: name || 'Type a name',
    length: nameLength(name),
    theme: picked.label,
    themes: stashThemes.map((t, i) => ({
      label: t.label,
      sample: stashName(typed || 'Currency', t),
      on: i === theme,
      pick: () => stash.set({ theme: i }),
    })),
    tabs: [typed.trim() || 'Currency', ...TABS].map((t) => ({ label: stashName(t, picked) })),
  };
}

mount(document.getElementById('tool-map'), mapView, map);
mount(document.getElementById('tool-sockets'), socketsView, socketStore);
mount(document.getElementById('tool-stash'), stashView, stash);
tabs(document.querySelector('.tools-tabs'));
