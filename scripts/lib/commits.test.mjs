import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSubject, MAX_SUBJECT } from './commits.mjs';

test('accepts typed subjects with or without a scope', () => {
  for (const s of [
    'feat(trade-manager): show the stash tab name on whisper cards',
    'fix: keep window position after a resolution change',
    'build(deps): bump vite to 8.1',
    'refactor(settings)!: store hotkeys per game',
    'chore(release): 0.7.0',
    'fix(item-inspector): price PoE2 uniques',
  ]) {
    assert.deepEqual(checkSubject(s), [], s);
  }
});

test('lets subjects that git and GitHub write pass', () => {
  for (const s of ['Merge branch main', 'Revert "feat: x"', 'fixup! feat: x', 'squash! fix: y']) {
    assert.deepEqual(checkSubject(s), [], s);
  }
});

test('rejects untyped, unknown or badly formed subjects', () => {
  for (const s of [
    'Add map tracker',
    'feature: add map tracker',
    'Feat: add map tracker',
    'feat(Trade Manager): x',
    'feat(trade):x',
    'feat:',
  ]) {
    assert.equal(checkSubject(s).length, 1, s);
  }
});

test('flags a full stop, extra spaces and long subjects', () => {
  assert.match(checkSubject('fix: handle empty logs.')[0], /full stop/);
  assert.match(checkSubject('fix:  handle empty logs')[0], /one space/);
  const long = `feat: ${'x'.repeat(MAX_SUBJECT)}`;
  assert.match(checkSubject(long)[0], /characters/);
});
