// Test-only helpers. Never import from non-test code.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { GameId } from '../game';

export type FixtureKind = 'items' | 'logs' | 'splits' | 'whispers' | 'trade' | 'market';

const root = fileURLToPath(new URL('../../fixtures/', import.meta.url));

export function fixturePath(game: GameId, kind: FixtureKind, name: string): string {
  return `${root}${game}/${kind}/${name}`;
}

export function readFixture(game: GameId, kind: FixtureKind, name: string): string {
  return readFileSync(fixturePath(game, kind, name), 'utf8');
}

/** Fixture pairs `<name>.txt` + `<name>.expected.json` in one folder. */
export function listFixturePairs(game: GameId, kind: FixtureKind): string[] {
  const dir = `${root}${game}/${kind}`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter(
      (f) => f.endsWith('.txt') && existsSync(`${dir}/${f.replace(/\.txt$/, '.expected.json')}`),
    )
    .map((f) => f.replace(/\.txt$/, ''));
}

export function readExpected<T>(game: GameId, kind: FixtureKind, name: string): T {
  return JSON.parse(readFixture(game, kind, `${name}.expected.json`)) as T;
}
