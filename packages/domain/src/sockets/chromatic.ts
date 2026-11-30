// Chromatic Orb maths (PoE1 only).
// Model: Siveran's community chromatic calculator (constants are the author's guesses, not GGG data).

export interface SocketColors {
  red: number;
  green: number;
  blue: number;
}

export interface ChromaticInput {
  /** Attribute requirements of the item (0 when absent). */
  requirements: { str: number; dex: number; int: number };
  socketCount: number;
  /** Minimum number of sockets of each colour wanted. */
  desired: SocketColors;
}

export interface ChromaticResult {
  /** Probability that one Chromatic Orb gives at least the desired colours (0..1), incl. the same-colours rule. */
  chancePerTry: number;
  /** 1 / chancePerTry, Infinity when impossible. */
  expectedTries: number;
  /** Chance of the desired colours from one independent roll of all sockets (no same-colours rule). */
  rawChance: number;
  /** Per-socket colour probabilities (sum to 1). */
  colorWeights: SocketColors;
}

/** Constants taken unchanged from Siveran's calculator. */
const X = 5;
const C = 5;
const MAX_ON_COLOR = 0.9;
export const MAX_SOCKETS = 6;

/** Per-socket colour probabilities from Str/Dex/Int requirements. */
export function colorWeights(requirements: ChromaticInput['requirements']): SocketColors {
  let str = Math.max(0, requirements.str);
  let dex = Math.max(0, requirements.dex);
  let int = Math.max(0, requirements.int);
  // No requirements: treated like the source's item parser (str = dex = int = 1).
  if (str + dex + int === 0) str = dex = int = 1;
  const total = str + dex + int;
  const nonZero = [str, dex, int].filter((r) => r > 0).length;

  const weight = (r: number): number => {
    if (nonZero === 1) {
      const denom = total + 3 * X + C;
      return r > 0
        ? (MAX_ON_COLOR * (X + C + r)) / denom
        : (1 - MAX_ON_COLOR) / 2 + (MAX_ON_COLOR * X) / denom;
    }
    if (nonZero === 2) return r > 0 ? (MAX_ON_COLOR * r) / total : 1 - MAX_ON_COLOR;
    return r / total;
  };
  return { red: weight(str), green: weight(dex), blue: weight(int) };
}

function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

/** Multinomial chance of at least `desired` colours over `sockets` independent rolls. */
export function atLeastChance(q: SocketColors, sockets: number, desired: SocketColors): number {
  let p = 0;
  for (let r = desired.red; r <= sockets; r++) {
    for (let g = desired.green; r + g <= sockets; g++) {
      const b = sockets - r - g;
      if (b < desired.blue) continue;
      const ways = factorial(sockets) / (factorial(r) * factorial(g) * factorial(b));
      p += ways * q.red ** r * q.green ** g * q.blue ** b;
    }
  }
  return p;
}

export function chromaticChance(input: ChromaticInput): ChromaticResult {
  const { socketCount: n, desired } = input;
  if (!Number.isInteger(n) || n < 1 || n > MAX_SOCKETS) {
    throw new RangeError(`socketCount must be an integer 1..${MAX_SOCKETS}, got ${n}`);
  }
  const want: SocketColors = {
    red: Math.max(0, Math.ceil(desired.red)),
    green: Math.max(0, Math.ceil(desired.green)),
    blue: Math.max(0, Math.ceil(desired.blue)),
  };
  const q = colorWeights(input.requirements);
  if (want.red + want.green + want.blue > n) {
    return { chancePerTry: 0, expectedTries: Infinity, rawChance: 0, colorWeights: q };
  }

  if (want.red + want.green + want.blue === 0) {
    return { chancePerTry: 1, expectedTries: 1, rawChance: 1, colorWeights: q };
  }

  const p = atLeastChance(q, n, want);
  // A Chromatic Orb never returns the same colours again; source models it as below.
  const collision = (q.red ** 2 + q.green ** 2 + q.blue ** 2) ** n;
  const chance = p >= 1 ? 1 : 1 - (1 - p) ** (1 / (1 - Math.min(collision, 1 - p)));
  return {
    chancePerTry: chance,
    expectedTries: chance > 0 ? 1 / chance : Infinity,
    rawChance: p,
    colorWeights: q,
  };
}
