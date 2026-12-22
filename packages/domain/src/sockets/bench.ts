import type { SocketColors } from './chromatic';
import { atLeastChance, type ChromaticInput, chromaticChance, colorWeights } from './chromatic';
import bench from './data/poe1-bench.json';

// Chromatic spam vs crafting bench recipes. Data: data/poe1-bench.json (costs as of its `accessed` date).

export interface BenchRecipe {
  id: string;
  label: string;
  /** Cost per use in Chromatic Orbs. */
  cost: number;
  /** Colours the recipe guarantees. */
  min: SocketColors;
}

export const POE1_BENCH_RECIPES: readonly BenchRecipe[] = bench.recipes;

export interface MethodResult {
  /** `chromatic` or the bench recipe id. */
  id: string;
  label: string;
  /** Chromatic Orbs per try. */
  costPerTry: number;
  /** Success chance per try (0..1). */
  chance: number;
  /** Expected Chromatic Orbs until success; Infinity when impossible. */
  expectedCost: number;
  /** Standard deviation of the total cost (geometric number of tries). */
  stdDev: number;
  /** True for the lowest expected cost (ties: all of them). */
  best: boolean;
}

const sum = (c: SocketColors) => c.red + c.green + c.blue;

function result(id: string, label: string, costPerTry: number, chance: number): MethodResult {
  const possible = chance > 0;
  return {
    id,
    label,
    costPerTry,
    chance,
    expectedCost: possible ? costPerTry / chance : Infinity,
    stdDev: possible ? (costPerTry * Math.sqrt(1 - chance)) / chance : Infinity,
    best: false,
  };
}

/**
 * A recipe applies when it forces only colours that are wanted and fits the item.
 * Forced sockets are fixed; the rest roll with the normal weights (Siveran model, no same-colours rule).
 */
function recipeChance(input: ChromaticInput, recipe: BenchRecipe): number | null {
  const { min } = recipe;
  const { desired, socketCount } = input;
  if (min.red > desired.red || min.green > desired.green || min.blue > desired.blue) return null;
  if (sum(min) === 0 || sum(min) > socketCount) return null;
  const rest: SocketColors = {
    red: desired.red - min.red,
    green: desired.green - min.green,
    blue: desired.blue - min.blue,
  };
  const free = socketCount - sum(min);
  if (sum(rest) > free) return null;
  return atLeastChance(colorWeights(input.requirements), free, rest);
}

/** Chromatic spam vs every applicable bench recipe, cheapest expected cost first. */
export function compareMethods(
  raw: ChromaticInput,
  recipes: readonly BenchRecipe[] = POE1_BENCH_RECIPES,
): MethodResult[] {
  const wish = (n: number) => Math.max(0, Math.ceil(n));
  const { red, green, blue } = raw.desired;
  const input = { ...raw, desired: { red: wish(red), green: wish(green), blue: wish(blue) } };
  const chromatic = chromaticChance(input);
  const rows = [result('chromatic', 'Chromatic Orb', 1, chromatic.chancePerTry)];
  for (const recipe of recipes) {
    const chance = recipeChance(input, recipe);
    if (chance !== null) rows.push(result(recipe.id, recipe.label, recipe.cost, chance));
  }
  rows.sort((a, b) => a.expectedCost - b.expectedCost || a.costPerTry - b.costPerTry);
  const bestCost = rows[0]?.expectedCost ?? Infinity;
  for (const row of rows) row.best = Number.isFinite(bestCost) && row.expectedCost === bestCost;
  return rows;
}

/**
 * Chromatic Orbs that are enough with probability `p` (0 < p < 1): the tries needed for the first
 * success to come by then (geometric), times the cost per try. `half the time` is p = 0.5.
 * Infinity when the method cannot succeed.
 */
export function costWithin(method: Pick<MethodResult, 'chance' | 'costPerTry'>, p: number): number {
  const { chance, costPerTry } = method;
  if (!(chance > 0)) return Infinity;
  if (chance >= 1) return costPerTry;
  const tries = Math.max(1, Math.ceil(Math.log(1 - p) / Math.log(1 - chance) - 1e-9));
  return tries * costPerTry;
}
