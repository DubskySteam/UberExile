import type { TradeFilterRow } from './trade-search';
import type { TradeStatIndex } from './trade-stats';

// Pseudo totals: the trade site's own sums (life, resistances, attributes, speed) across an
// item's mods. Searching the total instead of one explicit line also finds items that reach the
// same value through an implicit, a crafted mod or attributes. The ids are hard-coded, and a total
// is only offered when the game's live `/data/stats` lists its id: the trade site answers an id it
// doesn't know with a 400 ("Unknown stat provided"), and PoE2 has no attack or cast speed total.
// What each total sums follows the established trade tools and is not confirmed by GGG: life adds
// half the strength, mana half the intelligence, dual and "all" mods count fully towards each of
// their stats, negative rolls subtract, local weapon attack speed is left out, and only the
// sources below count.

/** Numeric stat ids (the part after `stat_`, shared by explicit, implicit, crafted, ...). */
const LIFE = '3299347043';
const MANA = '1050105434';
const ES = '3489782002';
const STR = '4080418644';
const DEX = '3261801346';
const INT = '328541901';
const ALL_ATTRIBUTES = '1379411836';
const STR_DEX = '538848803';
const STR_INT = ['1535626285', '2543977012'];
const DEX_INT = '2300185227';
const FIRE = '3372524247';
const COLD = '4220027924';
const LIGHTNING = '1671376347';
const CHAOS = '2923486259';
const ALL_ELEMENTAL = '2901986750';
const FIRE_COLD = '2915988346';
const FIRE_LIGHTNING = '3441501978';
const COLD_LIGHTNING = '4277795662';
const FIRE_CHAOS = '378817135';
const COLD_CHAOS = '3393628375';
const LIGHTNING_CHAOS = '3465022881';
const ATTACK_SPEED = '681332047';
const CAST_SPEED = '2891184298';

const STR_ALL = [STR, ALL_ATTRIBUTES, STR_DEX, ...STR_INT];
const DEX_ALL = [DEX, ALL_ATTRIBUTES, STR_DEX, DEX_INT];
const INT_ALL = [INT, ALL_ATTRIBUTES, DEX_INT, ...STR_INT];

interface PseudoRule {
  id: string;
  /** Trade text; `#` is the summed value. */
  text: string;
  /** Stats that make this total worth searching (an item with only strength gets no life total). */
  main: readonly string[];
  /** Every stat the total sums, with its factor. */
  parts: readonly (readonly [stat: string, factor: number])[];
}

const each = (stats: readonly string[], factor = 1) => stats.map((s) => [s, factor] as const);

export const PSEUDO_RULES: readonly PseudoRule[] = [
  {
    id: 'pseudo.pseudo_total_life',
    text: '+# total maximum Life',
    main: [LIFE],
    parts: [[LIFE, 1], ...each(STR_ALL, 0.5)],
  },
  {
    id: 'pseudo.pseudo_total_mana',
    text: '+# total maximum Mana',
    main: [MANA],
    parts: [[MANA, 1], ...each(INT_ALL, 0.5)],
  },
  {
    id: 'pseudo.pseudo_total_energy_shield',
    text: '+# total maximum Energy Shield',
    main: [ES],
    parts: [[ES, 1]],
  },
  {
    id: 'pseudo.pseudo_total_strength',
    text: '+# total to Strength',
    main: STR_ALL,
    parts: each(STR_ALL),
  },
  {
    id: 'pseudo.pseudo_total_dexterity',
    text: '+# total to Dexterity',
    main: DEX_ALL,
    parts: each(DEX_ALL),
  },
  {
    id: 'pseudo.pseudo_total_intelligence',
    text: '+# total to Intelligence',
    main: INT_ALL,
    parts: each(INT_ALL),
  },
  ...(
    [
      ['fire', 'Fire', [FIRE, ALL_ELEMENTAL, FIRE_COLD, FIRE_LIGHTNING, FIRE_CHAOS]],
      ['cold', 'Cold', [COLD, ALL_ELEMENTAL, FIRE_COLD, COLD_LIGHTNING, COLD_CHAOS]],
      [
        'lightning',
        'Lightning',
        [LIGHTNING, ALL_ELEMENTAL, FIRE_LIGHTNING, COLD_LIGHTNING, LIGHTNING_CHAOS],
      ],
      ['chaos', 'Chaos', [CHAOS, FIRE_CHAOS, COLD_CHAOS, LIGHTNING_CHAOS]],
    ] as const
  ).map(([key, name, stats]) => ({
    id: `pseudo.pseudo_total_${key}_resistance`,
    text: `+#% total to ${name} Resistance`,
    main: stats,
    parts: each(stats),
  })),
  {
    id: 'pseudo.pseudo_total_attack_speed',
    text: '+#% total Attack Speed',
    main: [ATTACK_SPEED],
    parts: [[ATTACK_SPEED, 1]],
  },
  {
    id: 'pseudo.pseudo_total_cast_speed',
    text: '+#% total Cast Speed',
    main: [CAST_SPEED],
    parts: [[CAST_SPEED, 1]],
  },
];

/** `explicit.stat_3299347043` → `3299347043`; null for pseudo or option stats. */
const statNumber = (statId: string) => /\.stat_(\d+)$/.exec(statId)?.[1] ?? null;

/** Mod sources summed into a total (assumed; enchants and other groups are left out). */
const SUMMED: ReadonlySet<TradeFilterRow['source']> = new Set([
  'explicit',
  'implicit',
  'crafted',
  'fractured',
]);

/**
 * Adds one pseudo row per total that `stats` (the game's trade stat list) has and the item has a positive main stat for (summed with the factors
 * above), enabled with `minOf(sum)`, and unticks the rows it covers. Pseudo rows
 * come first; the other rows keep their order. Pure.
 */
export function withPseudoRows(
  rows: readonly TradeFilterRow[],
  minOf: (value: number) => number,
  stats: Pick<TradeStatIndex, 'ids'>,
): TradeFilterRow[] {
  const covered = new Set<number>();
  const pseudo: TradeFilterRow[] = [];
  for (const rule of PSEUDO_RULES) {
    if (!stats.ids.has(rule.id)) continue;
    const factors = new Map(rule.parts);
    const hits = rows.flatMap((r, i) => {
      const stat = statNumber(r.statId);
      const factor = stat === null ? undefined : factors.get(stat);
      return factor !== undefined && r.value !== null && SUMMED.has(r.source)
        ? [{ i, stat, factor, value: r.value }]
        : [];
    });
    if (!hits.some((h) => h.value > 0 && h.stat !== null && rule.main.includes(h.stat))) continue;
    const sum = hits.reduce((total, h) => total + h.value * h.factor, 0);
    const value = Math.round(sum * 10) / 10;
    if (value <= 0) continue;
    // Rows summed at full weight are covered; strength (half into life) is covered by its own total.
    for (const h of hits) if (h.factor === 1) covered.add(h.i);
    pseudo.push({
      text: rule.text.replace('#', String(value)),
      source: 'pseudo',
      statId: rule.id,
      statText: rule.text,
      values: [value],
      value,
      enabled: true,
      min: minOf(value),
    });
  }
  return [...pseudo, ...rows.map((r, i) => (covered.has(i) ? { ...r, enabled: false } : r))];
}
