// Synthetic poe.ninja and trade site answers for the `showcase` scenario. All prices, ids and
// sellers are made up; the stat ids and texts are the trade site's public ones for the mods of
// the synthetic items the scenario checks (fixtures/poe1/items/syn-*).

export interface FakeResponse {
  status: number;
  body: unknown;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DIVINE_CHAOS = 180;

const spark = (data: number[]) => ({ totalChange: data.at(-1) ?? 0, data });

const currencyOverview = {
  core: { rates: { divine: 1 / DIVINE_CHAOS }, primary: 'chaos' },
  lines: [
    {
      id: 'divine',
      primaryValue: DIVINE_CHAOS,
      volumePrimaryValue: 412_000,
      sparkline: spark([0, 1.2, 0.8, 2.1, 3, 2.4, 3.6]),
    },
  ],
  items: [{ id: 'divine', name: 'Divine Orb', category: 'Currency', detailsId: 'divine-orb' }],
};

const uniqueArmourOverview = {
  lines: [
    {
      id: 1,
      name: 'Goldrim',
      baseType: 'Leather Cap',
      itemType: 'Helmet',
      chaosValue: 3,
      divineValue: 3 / DIVINE_CHAOS,
      listingCount: 214,
      detailsId: 'goldrim',
      sparkLine: spark([0, -4, -2, 5, 8, 6, 11]),
    },
    {
      id: 2,
      name: 'Tabula Rasa',
      baseType: 'Simple Robe',
      itemType: 'Body Armour',
      links: 6,
      chaosValue: 12,
      divineValue: 12 / DIVINE_CHAOS,
      listingCount: 388,
      detailsId: 'tabula-rasa-simple-robe',
      sparkLine: spark([0, 3, 1, -2, 4, 9, 7]),
    },
  ],
};

const stat = (group: string, hash: string, text: string) => ({
  id: `${group}.stat_${hash}`,
  text,
  type: group,
});
const LIFE = ['3299347043', '+# to maximum Life'] as const;
const PHYS = ['3032590688', 'Adds # to # Physical Damage to Attacks'] as const;
const ALL_RES = ['2901986750', '+#% to all Elemental Resistances'] as const;
const LIGHTNING = ['1671376347', '+#% to Lightning Resistance'] as const;
const FIRE_COLD = ['2915988346', '+#% to Fire and Cold Resistances'] as const;
const FIRE = ['3372524247', '+#% to Fire Resistance'] as const;
const COLD = ['4220027924', '+#% to Cold Resistance'] as const;

const tradeStats = {
  result: [
    {
      id: 'explicit',
      label: 'Explicit',
      entries: [LIFE, PHYS, ALL_RES, LIGHTNING, FIRE_COLD, FIRE, COLD].map(([h, t]) =>
        stat('explicit', h, t),
      ),
    },
    {
      id: 'implicit',
      label: 'Implicit',
      entries: [LIFE, ALL_RES, FIRE_COLD].map(([h, t]) => stat('implicit', h, t)),
    },
    {
      id: 'crafted',
      label: 'Crafted',
      entries: [LIFE, LIGHTNING].map(([h, t]) => stat('crafted', h, t)),
    },
  ],
};

// Only the permanent leagues: a made-up challenge league name would read like a real one.
const leagues = {
  result: ['Standard', 'Hardcore', 'SSF Standard', 'SSF Hardcore'].map((id) => ({
    id,
    realm: 'pc',
    text: id,
  })),
};

const SEARCH_ID = 'SynShowcase1';
const RESULT_IDS = Array.from({ length: 10 }, (_, i) => `syn-listing-${i + 1}`);
const PRICES: [number, 'chaos' | 'divine'][] = [
  [28, 'chaos'],
  [30, 'chaos'],
  [35, 'chaos'],
  [35, 'chaos'],
  [40, 'chaos'],
  [45, 'chaos'],
  [50, 'chaos'],
  [60, 'chaos'],
  [1, 'divine'],
  [1, 'divine'],
];

function listings(now: number) {
  return RESULT_IDS.map((id, i) => {
    const [amount, currency] = PRICES[i] ?? [1, 'divine'];
    const seller = `SellerChar${i + 1}`;
    return {
      id,
      listing: {
        method: 'psapi',
        indexed: new Date(now - (i * 7 + 3) * 60 * 60 * 1000 - (i % 3) * DAY_MS).toISOString(),
        stash: { name: 'Sale', x: i, y: 0 },
        price: { type: '~price', amount, currency },
        account: {
          name: `Seller${i + 1}#0000`,
          lastCharacterName: seller,
          online: i % 4 !== 3 ? { league: 'Standard' } : null,
        },
        whisper: `@${seller} Hi, I would like to buy your Two-Stone Ring listed for ${amount} ${currency} in Standard (stash tab "Sale"; position: left ${i + 1}, top 1)`,
      },
      item: {
        name: '',
        typeLine: 'Two-Stone Ring',
        baseType: 'Two-Stone Ring',
        ilvl: 80 + (i % 5),
      },
    };
  });
}

/** The answer for one request, or 404 for anything the showcase doesn't need. */
export function marketResponse(method: string, url: string): FakeResponse {
  const u = new URL(url);
  const type = u.searchParams.get('type');
  if (u.hostname === 'poe.ninja') {
    if (u.pathname.endsWith('/exchange/current/overview') && type === 'Currency')
      return { status: 200, body: currencyOverview };
    if (u.pathname.endsWith('/stash/current/item/overview') && type === 'UniqueArmour')
      return { status: 200, body: uniqueArmourOverview };
    if (u.pathname.includes('/current/overview') || u.pathname.includes('/item/overview'))
      return { status: 200, body: type && isExchange(u.pathname) ? emptyExchange : { lines: [] } };
  }
  if (u.hostname === 'www.pathofexile.com') {
    if (u.pathname === '/api/trade/data/stats') return { status: 200, body: tradeStats };
    if (u.pathname === '/api/trade/data/leagues') return { status: 200, body: leagues };
    if (method === 'POST' && u.pathname.startsWith('/api/trade/search/'))
      return { status: 200, body: { id: SEARCH_ID, result: RESULT_IDS, total: 37 } };
    if (u.pathname.startsWith('/api/trade/fetch/'))
      return { status: 200, body: { result: listings(Date.now()) } };
  }
  return { status: 404, body: { error: 'not in the preview market' } };
}

const isExchange = (path: string) => path.includes('/exchange/');
const emptyExchange = { core: { rates: {}, primary: 'chaos' }, lines: [], items: [] };
