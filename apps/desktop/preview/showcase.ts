// The `showcase` scenario: `live` plus every tool in use, for the site and README screenshots
// (`pnpm shots`). Everything is synthetic: syn-* fixtures, made-up players, prices and runs.

import type { MapHistory } from '@uberexile/domain/session';
import { type HistoryEntry, parseTradeWhisper } from '@uberexile/domain/whisper-trade';
import { SPLITS_FILE, SPLITS_KEY } from '@/features/campaign-splits/runs-store';
import { MAP_RUNS_FILE, MAP_RUNS_KEY } from '@/features/dashboard/map-runs-store';
import { discordPresenceOwner } from '@/features/discord-presence/settings';
import { hotkeysSettingsOwner } from '@/features/hotkeys/settings';
import { PINS_FILE, PINS_KEY } from '@/features/item-inspector/pins';
import { inspectorSettingsOwner } from '@/features/item-inspector/settings';
import { type MapsState, regexSettingsOwner } from '@/features/regex-generator/settings';
import { socketSettingsOwner } from '@/features/socket-helper/settings';
import { stashNamesOwner } from '@/features/stash-names/settings';
import { LEDGER_FILE, LEDGER_KEY } from '@/features/trade-manager/ledger-store';
import divine from '../../../packages/domain/fixtures/poe1/items/syn-currency-divine.txt?raw';
import arc from '../../../packages/domain/fixtures/poe1/items/syn-gem-arc.txt?raw';
import bodyArmour from '../../../packages/domain/fixtures/poe1/items/syn-rare-body-armour.txt?raw';
import map from '../../../packages/domain/fixtures/poe1/items/syn-rare-map.txt?raw';
import ring from '../../../packages/domain/fixtures/poe1/items/syn-rare-ring-advanced.txt?raw';
import goldrim from '../../../packages/domain/fixtures/poe1/items/syn-unique-goldrim.txt?raw';
import tabula from '../../../packages/domain/fixtures/poe1/items/syn-unique-tabula-rasa.txt?raw';
import whispers from '../../../packages/domain/fixtures/poe1/whispers/syn-trade-site.txt?raw';
import { fakeClipboard, seedStore } from './plugins';
import { SHOWCASE_MS } from './scenarios';
import { campaignRuns } from './showcase-splits';

/** The Socket Helper's input: a Dex and Int base with five sockets. */
const SOCKET_INPUT = {
  requirements: { str: 0, dex: 155, int: 62 },
  socketCount: 5,
  desired: { red: 1, green: 3, blue: 1 },
};

/** The Regex Generator's map search: reflect, no regen and a curse avoided, plus ground and
 * hexproof near the top of the mod list so coloured rows show; more life or speed, 70% quantity. */
const JUICY_MAPS: MapsState = {
  set: 'map',
  avoid: [
    'MapBurningGroundMapWorlds',
    'MapHexproofMapWorlds',
    'MapMonsterPhysicalReflectionMapWorlds',
    'MapMonsterElementalReflectionMapWorlds',
    'MapPlayerNoLifeESRegenMapWorlds',
    'MapPlayerReducedRegenMapWorlds',
    'MapPlayerCurseElementalWeaknessMapWorlds',
  ],
  want: ['MapMonsterLifeMapWorlds', 'MapMonsterFastMapWorlds'],
  wantMode: 'any',
  minQuantity: 70,
};

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const lf = (text: string) => text.replace(/\r\n/g, '\n');

/** Feature settings as settings.json stores them (`features.<id>`). */
const stored = <T>(
  owner: { id: string; settings: { version: number; defaults: T } },
  value: Partial<T>,
) => ({
  [owner.id]: { version: owner.settings.version, value: { ...owner.settings.defaults, ...value } },
});

export const showcaseFeatures = {
  // Copied items are priced and shown on the page (there is no overlay window in the preview).
  ...stored(inspectorSettingsOwner, {
    watchClipboard: true,
    watchAction: 'price',
    display: 'page',
  }),
  // The current map search is the first saved one, so the answer card carries its name.
  ...stored(regexSettingsOwner, {
    tab: 'maps',
    maps: JUICY_MAPS,
    presets: [
      { id: 'showcase-juicy', name: 'T16 juicy', tab: 'maps', state: JUICY_MAPS },
      {
        id: 'showcase-speed',
        name: 'Speed farm',
        tab: 'maps',
        state: {
          ...JUICY_MAPS,
          avoid: JUICY_MAPS.avoid.slice(0, 4),
          want: [],
          minQuantity: 0,
        },
      },
      {
        id: 'showcase-boss',
        name: 'Boss rush',
        tab: 'maps',
        state: {
          ...JUICY_MAPS,
          avoid: [
            'MapDangerousBossMapWorlds',
            'MapPlayerNoLifeESRegenMapWorlds',
            'MapHexproofMapWorlds',
          ],
          want: ['MapMassiveBossMapWorlds'],
          minQuantity: 0,
        },
      },
      {
        id: 'showcase-rgb',
        name: 'Linked R-G-B',
        tab: 'vendor',
        state: { links: 0, colours: 'rgb', movementSpeed: 0, gemLevel: 0 },
      },
    ],
  }),
  // The page shows the first recent item; the names are bases, the numbers made up.
  ...stored(socketSettingsOwner, {
    lastInput: SOCKET_INPUT,
    recent: [
      { id: 'showcase-coat', name: 'Varnished Coat', input: SOCKET_INPUT },
      {
        id: 'showcase-pelt',
        name: 'Lion Pelt',
        input: {
          requirements: { str: 0, dex: 150, int: 0 },
          socketCount: 6,
          desired: { red: 0, green: 2, blue: 2 },
        },
      },
      {
        id: 'showcase-bow',
        name: 'Thicket Bow',
        input: {
          requirements: { str: 0, dex: 124, int: 0 },
          socketCount: 6,
          desired: { red: 2, green: 4, blue: 0 },
        },
      },
    ],
  }),
  ...stored(stashNamesOwner, {
    tabs: ['Currency', 'Maps', 'Scarabs', 'Essences', 'Uniques', 'Gems', 'Divination', 'Dump'],
  }),
  // The own build button on, with a made-up link.
  ...stored(discordPresenceOwner, {
    show: {
      ...discordPresenceOwner.settings.defaults.show,
      ownButton: { enabled: true, site: 'pobb', label: '', url: 'https://pobb.in/showcase' },
    },
  }),
  ...stored(hotkeysSettingsOwner, {
    commands: [
      { id: 'hideout', label: 'Hideout', command: '/hideout' },
      { id: 'kingsmarch', label: 'Kingsmarch', command: '/kingsmarch' },
      { id: 'exit', label: 'Exit to character select', command: '/exit' },
    ],
  }),
};

/** Overrides of app settings `hotkeys` (action id → accelerator). */
export const showcaseHotkeys = {
  'hotkeys.cmd.hideout': 'F5',
  'hotkeys.cmd.kingsmarch': 'F6',
  'hotkeys.cmd.exit': 'F9',
};

function tradeHistory(now: number): HistoryEntry[] {
  const players = ['QuietBuyer', 'MapRunner', 'BeltCollector', 'OrbTrader', 'LateNightExile'];
  const requests = lf(whispers)
    .split('\n')
    .flatMap((line) => {
      const request = parseTradeWhisper(line, 'poe1');
      return request ? [request] : [];
    });
  // Two weeks of evenings with a few trades each (none on some days), so the daily chart reads.
  const perDay = [3, 0, 2, 5, 1, 0, 4, 2, 6, 3, 0, 2, 4, 3];
  const today = new Date(now).setHours(0, 0, 0, 0);
  const entries: HistoryEntry[] = [];
  perDay.forEach((count, d) => {
    const daysAgo = perDay.length - 1 - d;
    // Today's trades finished in the last couple of hours; earlier days in the evening.
    const evening =
      daysAgo === 0 ? now - (count * 40 + 20) * MIN : today - daysAgo * DAY + 18 * HOUR;
    for (let i = 0; i < count; i++) {
      const n = entries.length;
      const request = requests[n % requests.length];
      if (!request) continue;
      const finishedAt = evening + i * 37 * MIN + (n % 5) * 3 * MIN;
      if (finishedAt > now) continue;
      entries.push({
        id: `syn-trade-${n + 1}`,
        direction: n % 4 === 3 ? 'outgoing' : 'incoming',
        player: players[n % players.length] ?? 'Exile',
        request,
        finishedAt,
      });
    }
  });
  return entries.sort((a, b) => b.finishedAt - a.finishedAt);
}

/** Map runs of the past six days (today's come from the session the log replays). */
function mapHistory(now: number): MapHistory {
  const today = new Date(now).setHours(0, 0, 0, 0);
  const perDay = [9, 0, 13, 6, 15, 8];
  const runs: MapHistory['runs'] = [];
  const spans: MapHistory['spans'] = [];
  perDay.forEach((count, d) => {
    const evening = today - (perDay.length - d) * DAY + 19 * HOUR;
    for (let i = 0; i < count; i++) {
      const [name, areaId, areaLevel] = SESSION_MAPS[(d + i) % SESSION_MAPS.length] ?? MAP;
      runs.push({
        game: 'poe1',
        league: 'Standard',
        name,
        areaId,
        areaLevel,
        startedAt: evening + i * 9 * MIN,
        activeMs: (5 + ((d * 7 + i * 3) % 5)) * MIN,
        character: { name: 'Exile', characterClass: 'Witch', level: 93 },
      });
    }
    if (count > 0)
      spans.push({
        game: 'poe1',
        league: 'Standard',
        startedAt: evening - 10 * MIN,
        lastEventAt: evening + count * 9 * MIN,
      });
  });
  return { runs, spans };
}

/** Maps of the replayed session: name, area id, level, minutes inside. */
const MAP: [string, string, number, number] = ['Strand', 'MapWorldsStrand', 83, 6];
const SESSION_MAPS: [string, string, number, number][] = [
  MAP,
  ['Crimson Temple', 'MapWorldsCrimsonTemple', 83, 7],
  ['Toxic Sewer', 'MapWorldsToxicSewer', 83, 5],
  ['Dunes', 'MapWorldsDunes', 82, 6],
  ['Cemetery', 'MapWorldsCemetery', 83, 7],
];

export interface LogStep {
  /** Delay after the previous step. */
  afterMs: number;
  /** `sim:log` scenario format. */
  msg: string;
}

const HIDEOUT = ': You have entered Your Hideout.';

/**
 * The session the log replays: a few maps with hideout stops, a death and a level-up, then trade
 * whispers while the last map runs. Lasts SHOWCASE_MS; the item copies come at its end.
 */
export function showcaseLog(): LogStep[] {
  const out: LogStep[] = [{ afterMs: 500, msg: HIDEOUT }];
  const at = (afterMs: number, msg: string) => out.push({ afterMs, msg });
  SESSION_MAPS.forEach(([name, areaId, level, minutes], i) => {
    at(MIN, `[DEBUG] Generating level ${level} area "${areaId}" with seed ${1000 + i}`);
    at(300, `: You have entered ${name}.`);
    if (i === 1) at(3 * MIN, ': Exile has been slain.');
    if (i === 2) at(2 * MIN, ': Exile (Witch) is now level 94');
    const last = i === SESSION_MAPS.length - 1;
    if (!last) at((i === 1 ? minutes - 3 : i === 2 ? minutes - 2 : minutes) * MIN, HIDEOUT);
  });
  at(40_000, `@From QuietBuyer: ${WHISPER_GOLDRIM}`);
  at(25_000, `@From <GLD> GuildBuyer: ${WHISPER_ORBS}`);
  at(20_000, `@From MapRunner: ${WHISPER_TABULA}`);
  return out;
}

const WHISPER_GOLDRIM =
  'Hi, I would like to buy your Goldrim Leather Cap listed for 3 chaos in Standard (stash tab "Sale"; position: left 4, top 2)';
const WHISPER_ORBS = "Hi, I'd like to buy your 100 Chaos Orb for my 1 Divine Orb in Standard.";
const WHISPER_TABULA =
  'Hi, I would like to buy your Tabula Rasa Simple Robe listed for 12 chaos in Standard (stash tab "Sale"; position: left 1, top 2)';

function pins(now: number) {
  const pin = (
    id: string,
    title: string,
    subtitle: string | null,
    itemText: string,
    ago: number,
  ) => ({
    id,
    game: 'poe1',
    league: 'Standard',
    title,
    subtitle,
    itemText: lf(itemText),
    at: now - ago,
    pricedAt: now - ago,
    pinnedAt: now - ago,
  });
  /** A poe.ninja-style quote over the last week, ending at `chaos`. */
  const ninja = (chaos: number, listings: number, drift: number[]) => ({
    chaos,
    divine: chaos / 180,
    listings,
    confidence: 'high',
    quantity: 1,
    points: drift.map((d, i) => ({
      date: new Date(now - (drift.length - 1 - i) * DAY).toISOString().slice(0, 10),
      chaos: Math.round(chaos * d * 10) / 10,
    })),
  });
  return [
    {
      ...pin('syn-pin-tabula', 'Tabula Rasa', 'Simple Robe', tabula, 40 * MIN),
      quote: {
        chaos: 12,
        divine: 12 / 180,
        listings: 388,
        confidence: 'high',
        quantity: 1,
        points: [11, 11.4, 11.2, 10.8, 11.5, 12.1, 12].map((chaos, i) => ({
          date: new Date(now - (6 - i) * DAY).toISOString().slice(0, 10),
          chaos,
        })),
        ninjaUrl: 'https://poe.ninja/poe1/economy/standard/unique-armours/tabula-rasa-simple-robe',
      },
      minChaos: null,
    },
    {
      ...pin('syn-pin-plate', 'Doom Shell', 'Astral Plate', bodyArmour, 25 * MIN),
      quote: null,
      minChaos: 65,
    },
    {
      ...pin('syn-pin-divine', 'Divine Orb', null, divine, 3 * HOUR),
      quote: ninja(180, 2400, [0.97, 0.98, 1, 0.99, 1.01, 1, 1]),
      minChaos: null,
    },
    {
      ...pin('syn-pin-goldrim', 'Goldrim', 'Leather Cap', goldrim, 5 * HOUR),
      quote: ninja(1, 640, [1, 1, 1.1, 1, 0.9, 1, 1]),
      minChaos: null,
    },
    {
      ...pin('syn-pin-arc', 'Arc', null, arc, 8 * HOUR),
      quote: ninja(2, 310, [1.2, 1.1, 1, 1, 0.9, 1, 1]),
      minChaos: null,
    },
    {
      ...pin('syn-pin-map', 'Grim Haven', 'Strand Map', map, 26 * HOUR),
      quote: null,
      minChaos: 3,
    },
  ];
}

/** Copies the synthetic rare ring, as Ctrl+C in game would (priced by the fake market). */
export const copyShowcaseRare = (): void => fakeClipboard.copy(lf(ring));

/** Seeds the data files; the item copies come at the end of the replayed session. */
export function startShowcase(): void {
  const now = Date.now();
  seedStore(LEDGER_FILE, { [LEDGER_KEY]: tradeHistory(now) });
  seedStore(MAP_RUNS_FILE, { [MAP_RUNS_KEY]: mapHistory(now) });
  seedStore(PINS_FILE, { [PINS_KEY]: pins(now) });
  seedStore(SPLITS_FILE, { [SPLITS_KEY]: campaignRuns(now) });
  setTimeout(() => fakeClipboard.copy(lf(goldrim)), SHOWCASE_MS - 50_000);
  setTimeout(copyShowcaseRare, SHOWCASE_MS - 20_000);
}
