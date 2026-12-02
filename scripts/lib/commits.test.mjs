import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBranchCommit, checkPrTitle, checkSubject, MAX_SUBJECT } from './commits.mjs';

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

test('branch commits: subject rules apply, unfinished work does not land', () => {
  assert.deepEqual(checkBranchCommit('feat(trade-manager): add a choice of sounds'), []);
  assert.deepEqual(checkBranchCommit('Revert "feat: x"'), []);
  for (const s of [
    'fixup! feat: x',
    'squash! fix: y',
    'amend! fix: y',
    "Merge branch 'master' into feat/x",
    'WIP',
    'wip: sounds',
    'feat(trade-manager): wip sounds',
    'Add sounds',
  ]) {
    assert.equal(checkBranchCommit(s).length, 1, s);
  }
});

test('a PR title sums up the branch instead of copying a commit', () => {
  const subjects = ['feat(notify): add generated sounds', 'feat(trade-manager): pick the sound'];
  assert.deepEqual(checkPrTitle('feat(trade-manager): notification sounds', subjects), []);
  assert.equal(checkPrTitle(' feat(notify): add generated sounds', subjects).length, 1);
});
