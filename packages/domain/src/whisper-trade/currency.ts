import type { GameId } from '../game';

// Currency id <-> name (trade-site ids, /api/trade/data/static).
// Item whispers use the id (`10 chaos`), bulk whispers the full name (`Chaos Orb`).

const POE1_CURRENCY: Readonly<Record<string, string>> = {
  chaos: 'Chaos Orb',
  divine: 'Divine Orb',
  exalted: 'Exalted Orb',
  mirror: 'Mirror of Kalandra',
  alch: 'Orb of Alchemy',
  alt: 'Orb of Alteration',
  fusing: 'Orb of Fusing',
  chrome: 'Chromatic Orb',
  jewellers: "Jeweller's Orb",
  engineers: "Engineer's Orb",
  chance: 'Orb of Chance',
  scour: 'Orb of Scouring',
  regal: 'Regal Orb',
  vaal: 'Vaal Orb',
  annul: 'Orb of Annulment',
  blessed: 'Blessed Orb',
  regret: 'Orb of Regret',
  gcp: "Gemcutter's Prism",
  chisel: "Cartographer's Chisel",
  wisdom: 'Scroll of Wisdom',
  portal: 'Portal Scroll',
  scrap: "Armourer's Scrap",
  whetstone: "Blacksmith's Whetstone",
  bauble: "Glassblower's Bauble",
  transmute: 'Orb of Transmutation',
  aug: 'Orb of Augmentation',
};

/** PoE2 reuses the PoE1 table until its own ids are checked. */
const CURRENCY_BY_GAME: Record<GameId, Readonly<Record<string, string>>> = {
  poe1: POE1_CURRENCY,
  poe2: POE1_CURRENCY,
};

const lookup = new Map<GameId, Map<string, string>>();

function lookupFor(game: GameId): Map<string, string> {
  let map = lookup.get(game);
  if (!map) {
    map = new Map();
    for (const [id, name] of Object.entries(CURRENCY_BY_GAME[game])) {
      map.set(id, id);
      map.set(name.toLowerCase(), id);
    }
    lookup.set(game, map);
  }
  return map;
}

/** Trade-site currency id for an id or full name (`Chaos Orb` -> `chaos`), or null when unknown. */
export function currencyId(text: string, game: GameId): string | null {
  return lookupFor(game).get(text.trim().toLowerCase()) ?? null;
}

/** Full name for a currency id, or null when unknown. */
export function currencyName(id: string, game: GameId): string | null {
  return CURRENCY_BY_GAME[game][id] ?? null;
}
