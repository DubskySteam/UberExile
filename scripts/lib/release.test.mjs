import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  branchProblem,
  collectNotes,
  compareVersions,
  installerName,
  installerUrl,
  notesFor,
  notesProblems,
  prepareProblem,
  releaseTargets,
  SYMBOL_FILES,
  symbolUpload,
} from './release.mjs';

const PROJECT = { repo: 'owner/app', legacyReleasesRepo: 'owner/app-releases' };

function fakeRepo(fragments = {}) {
  const root = mkdtempSync(join(tmpdir(), 'uberexile-release-'));
  const dir = join(root, 'docs/releases/unreleased');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '.gitkeep'), '');
  for (const [name, text] of Object.entries(fragments)) writeFileSync(join(dir, name), text);
  return root;
}

test('collectNotes joins the fragments in name order and skips .gitkeep', () => {
  const root = fakeRepo({ 'b-fix.md': '- Fixed b.\n', 'a-feature.md': '- Added a.\n\n' });
  assert.deepEqual(collectNotes(root), {
    files: ['docs/releases/unreleased/a-feature.md', 'docs/releases/unreleased/b-fix.md'],
    text: '- Added a.\n- Fixed b.',
  });
});

test('collectNotes is empty without fragments', () => {
  assert.deepEqual(collectNotes(fakeRepo()), { files: [], text: '' });
});

test('notesFor prefers the gathered file, previews fragments, else null', () => {
  const root = fakeRepo({ 'a.md': '- Added a.' });
  assert.deepEqual(notesFor(root, '1.2.0'), {
    source: '1 unreleased fragment(s)',
    text: '- Added a.',
    preview: true,
  });
  writeFileSync(join(root, 'docs/releases/1.2.0.md'), '- Gathered.\n');
  assert.deepEqual(notesFor(root, '1.2.0'), {
    source: 'docs/releases/1.2.0.md',
    text: '- Gathered.',
  });
  assert.equal(notesFor(fakeRepo(), '1.2.0'), null);
});

test('compareVersions orders numerically', () => {
  assert.ok(compareVersions('0.10.0', '0.9.9') > 0);
  assert.ok(compareVersions('1.0.0', '1.0.1') < 0);
  assert.equal(compareVersions('2.3.4', '2.3.4'), 0);
});

test('branchProblem allows master and patch releases on release/x.y only', () => {
  assert.equal(branchProblem('master', '0.6.0', '0.7.0'), null);
  assert.equal(branchProblem('release/0.7', '0.7.0', '0.7.1'), null);
  assert.match(branchProblem('release/0.7', '0.7.1', '0.8.0'), /only ships 0\.7\.x/);
  assert.match(branchProblem('feat/x', '0.6.0', '0.7.0'), /master or release/);
  assert.match(branchProblem('master', '0.7.0', '0.7.0'), /not higher/);
  assert.match(branchProblem('master', '0.7.0', '0.6.9'), /not higher/);
});

const CLEAN = {
  branch: 'master',
  dirty: false,
  upstream: 'github/master',
  ahead: 0,
  behind: 0,
  localTag: false,
  remoteTag: false,
};

test('prepareProblem passes a clean master that matches its remote', () => {
  assert.equal(prepareProblem('0.6.0', '0.7.0', CLEAN), null);
});

test('prepareProblem refuses dirty, unpushed, stale, untracked and tagged states', () => {
  const why = (patch) => prepareProblem('0.6.0', '0.7.0', { ...CLEAN, ...patch });
  assert.match(why({ branch: 'feat/x' }), /master or release/);
  assert.match(why({ dirty: true }), /not clean/);
  assert.match(why({ upstream: null }), /no upstream/);
  assert.match(why({ ahead: 2 }), /2 commit\(s\) not on github\/master/);
  assert.match(why({ behind: 1 }), /behind/);
  assert.match(why({ localTag: true }), /v0\.7\.0 already exists/);
  assert.match(why({ remoteTag: true }), /v0\.7\.0 already exists/);
});

test('notesProblems flags non-bullets, task ids and internal references', () => {
  assert.deepEqual(notesProblems('- Fixed the UTF-8 log reader.\n- Prices for PoE 2 gems.\n'), []);
  const problems = notesProblems(
    '## Fixes\n- Fixed it (ABC-12).\n- See internal/notes.\n-missing space',
  );
  assert.equal(problems.length, 4);
  assert.match(problems[0], /## Fixes" is not a "- " bullet/);
  assert.match(problems[1], /task id/);
  assert.match(problems[2], /internal docs/);
  assert.match(problems[3], /not a "- " bullet/);
});

test('the bridge target carries only latest.json and its URL points at this repo', () => {
  const installer = installerName('UberExile', '0.7.0');
  assert.equal(installer, 'UberExile_0.7.0_x64-setup.exe');
  assert.deepEqual(releaseTargets(PROJECT, { bridge: true, installer }), [
    { repo: 'owner/app', assets: [installer, 'latest.json'], bridge: false },
    { repo: 'owner/app-releases', assets: ['latest.json'], bridge: true },
  ]);
  assert.equal(releaseTargets(PROJECT, { bridge: false, installer }).length, 1);
  assert.equal(
    installerUrl(PROJECT, 'v0.7.0', installer),
    'https://github.com/owner/app/releases/download/v0.7.0/UberExile_0.7.0_x64-setup.exe',
  );
});

test('symbolUpload skips without a Sentry project or token and never forwards the token', () => {
  assert.match(symbolUpload(PROJECT, { SENTRY_AUTH_TOKEN: 't' }).skip, /sentryProject/);
  const project = { ...PROJECT, sentryProject: 'org/app' };
  assert.match(symbolUpload(project, {}).skip, /SENTRY_AUTH_TOKEN/);
  const up = symbolUpload(project, { SENTRY_AUTH_TOKEN: 'secret' });
  assert.deepEqual(up.args.slice(-2), SYMBOL_FILES);
  assert.deepEqual(up.env, {
    SENTRY_ORG: 'org',
    SENTRY_PROJECT: 'app',
    SENTRY_FORCE_ENV_TOKEN: '1',
  });
  assert.ok(!JSON.stringify(up).includes('secret'));
});
