// Discord Presence on the site: put the lines together and see the profile. Everything on the
// profile comes from the app's own builder (buildPresence).
import { buildIdlePresence, buildPresence, formatClock, presenceLine } from './logic.js';
import { move, PARTS, put, SCENES } from './presence-data.js';
import { tabs } from './tabs.js';
import { mount, store } from './view.js';

const APPS = ['UberExile', 'CuteExile'];
const TIMERS = ['zone', 'session', 'off'];
const LEAGUES = ['full', 'short', 'mode'];
const PICTURES = ['game', 'app'];
const CLOSED = 3;

const presence = store({
  scene: 0,
  lines: [
    ['zone', 'areaLevel'],
    ['class', 'level', 'league'],
  ],
  name: 0,
  timer: 0,
  league: 0,
  picture: 0,
  website: true,
  build: true,
  campaign: true,
  closed: false,
  dragging: null,
});

const root = document.getElementById('presence');
const place = (part, line, before) =>
  presence.set({ lines: put(presence.state.lines, part, line, before), dragging: null });

/** The arrows keep the focus on the part they moved. */
function shift(line, from, step) {
  presence.set({ lines: move(presence.state.lines, line, from, step) });
  const buttons = root
    .querySelectorAll(`[data-line="${line}"] .part`)
    [from + step].querySelectorAll('button');
  const wanted = buttons[step < 0 ? 0 : 1];
  (wanted.disabled ? buttons[step < 0 ? 1 : 0] : wanted).focus();
}

const dragged = (event) => {
  event.preventDefault();
  event.stopPropagation();
  const part = event.dataTransfer.getData('text/plain');
  return part in PARTS ? part : null;
};

const draggable = (part) => ({
  start: (event) => {
    event.dataTransfer.setData('text/plain', part);
    event.dataTransfer.effectAllowed = 'move';
    presence.set({ dragging: part });
  },
  end: () => presence.set({ dragging: null }),
});

/** Dropped on another part: before it, or behind it on its right half. */
function dropOn(event, line, target) {
  const part = dragged(event);
  if (!part || part === target) return presence.set({ dragging: null });
  const box = event.currentTarget.getBoundingClientRect();
  const others = presence.state.lines[line].filter((p) => p !== part);
  const behind = event.clientX > box.left + box.width / 2;
  place(part, line, behind ? others[others.indexOf(target) + 1] : target);
}

function lineView(parts, index, reads, used) {
  return {
    reads: !parts.length
      ? index === 0
        ? 'Empty: shows Path of Exile'
        : 'Empty: this line is left out'
      : reads
        ? `Reads as: ${reads}`
        : 'Nothing to show yet',
    parts: parts.map((part, i) => ({
      nth: i + 1,
      name: PARTS[part],
      first: i === 0,
      last: i === parts.length - 1,
      leftLabel: `Move ${PARTS[part]} left`,
      rightLabel: `Move ${PARTS[part]} right`,
      offLabel: `Take ${PARTS[part]} off`,
      left: () => shift(index, i, -1),
      right: () => shift(index, i, 1),
      off: () => place(part, null),
      drop: (event) => dropOn(event, index, part),
      ...draggable(part),
    })),
    options: [
      { value: '', label: '+ Add' },
      ...Object.entries(PARTS).map(([value, label]) => ({
        value,
        label,
        used: used.includes(value),
      })),
    ],
    add: (event) => {
      const part = event.target.value;
      event.target.value = '';
      if (part) place(part, index);
    },
    drop: (event) => {
      const part = dragged(event);
      if (part) place(part, index);
    },
  };
}

function noteFor({ scene, closed, lines }, inRun) {
  if (scene === CLOSED)
    return closed
      ? 'With the game closed, friends see "Not in game" and no timer.'
      : 'Off by default: your profile clears when you close the game.';
  if (inRun)
    return 'A campaign run fills the presence, its clock the timer; your lines come back after it.';
  if (scene === 1) return 'Towns and hideouts leave the area level out.';
  if (lines.flat().includes('characterName'))
    return 'Anyone who sees your profile sees your character name.';
  return 'It changes by itself with every zone. Nothing you leave out is shown.';
}

function presenceView(state) {
  const { scene, lines, closed } = state;
  const input = SCENES[Math.min(scene, SCENES.length - 1)];
  const fields = {
    details: lines[0],
    state: lines[1],
    leagueStyle: LEAGUES[state.league],
    ssf: false,
    timer: TIMERS[state.timer],
    largeImage: PICTURES[state.picture],
    cornerImage: true,
    websiteButton: state.website,
    ownButton: { enabled: state.build, site: 'pobb', label: '', url: 'https://pobb.in/example' },
    campaignRun: state.campaign,
  };
  const app = {
    hoverText: 'UberExile',
    button: { label: 'Visit website', url: 'https://uberexile.dubsky.dev/' },
  };
  const activity =
    scene === CLOSED
      ? buildIdlePresence(fields, 'poe1', app)
      : buildPresence(input, fields, 'poe1', app);
  const active = scene !== CLOSED || closed;
  const used = lines.flat();
  const choice = (key, names) =>
    names.map((_, i) => ({ on: state[key] === i, pick: () => presence.set({ [key]: i }) }));
  const toggle = (key) => ({
    on: state[key],
    toggle: () => presence.set({ [key]: !state[key] }),
  });
  return {
    active,
    blank: !active,
    big: activity.largeImageKey === 'logo' ? 'app' : 'game',
    corner: activity.smallImageKey !== null,
    app: APPS[state.name],
    listed: active ? `Playing ${APPS[state.name]}` : 'Online',
    shown: [
      { text: activity.details },
      { text: activity.state },
      // The sample sessions all end at 0, so a start is the time since then.
      activity.startMs !== null && {
        text: `${formatClock(-activity.startMs)} elapsed`,
        timer: true,
      },
    ].filter((line) => line?.text),
    buttons: activity.buttons,
    lines: lines.map((parts, i) => lineView(parts, i, presenceLine(parts, input, fields), used)),
    dragging: state.dragging !== null,
    over: (event) => event.preventDefault(),
    dropOff: (event) => {
      const part = dragged(event);
      if (part) place(part, null);
    },
    unused: Object.keys(PARTS)
      .filter((part) => !used.includes(part))
      .map((part) => ({
        name: PARTS[part],
        addLabel: `Add ${PARTS[part]} to line 2`,
        add: () => place(part, 1),
        ...draggable(part),
      })),
    names: choice('name', APPS),
    timers: choice('timer', TIMERS),
    leagues: choice('league', LEAGUES),
    pictures: choice('picture', PICTURES),
    website: toggle('website'),
    build: toggle('build'),
    campaign: toggle('campaign'),
    closed: toggle('closed'),
    note: noteFor(state, scene === 2 && state.campaign),
  };
}

mount(root, presenceView, presence);
tabs(root?.querySelector('[role="tablist"]'), (scene) => presence.set({ scene }));
