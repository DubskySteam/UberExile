#!/usr/bin/env node
// Releases follow CONTRIBUTING.md ("Branches"): one `chore(release): <version>` commit, an
// annotated v<version> tag on it, then a signed installer on GitHub Releases.
//
//   pnpm release prepare <patch|minor|major|x.y.z> [--dry-run]
//     On master or release/<major>.<minor>, with a clean tree and nothing unpushed: gathers
//     docs/releases/unreleased/ into docs/releases/<version>.md, bumps the version everywhere,
//     commits and tags. Nothing leaves this machine; push the commit and the tag yourself.
//
//   pnpm release [--bridge] [--publish] [--skip-build] [--dry-run]
//     From the pushed tag at HEAD: builds and signs the NSIS installer, writes the updater's
//     latest.json and creates the release on package.json#uberexile.repo. --bridge also creates
//     a release on legacyReleasesRepo carrying only latest.json, whose URL points at the installer
//     here, so 0.6 installs (which still ask that repo) update across.
//     Releases are DRAFTS unless --publish: publish this repo's release before the bridge one.
//     --dry-run prints the targets and the manifest without building or calling gh.
//
// Notes show on the GitHub release and, as plain text, in Settings → Updates: keep "- " bullets.
// Signing key: $TAURI_SIGNING_PRIVATE_KEY (content or path), else ~/.tauri/uberexile-updater.key.
// Password: $TAURI_SIGNING_PRIVATE_KEY_PASSWORD, else asked (hidden) and checked before the build.
// Crash report symbols: with $SENTRY_AUTH_TOKEN (an organization token, never a personal one) the
// exe and PDB are uploaded to package.json#uberexile.sentryProject with the `sentry` CLI before
// the GitHub release is created; without it the upload is skipped. The PDB never ships.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { sourceMapLeaks } from './lib/bundle.mjs';
import { readProject } from './lib/project.mjs';
import { askHidden } from './lib/prompt.mjs';
import {
  collectNotes,
  installerName,
  installerUrl,
  notesFor,
  notesPath,
  notesProblems,
  prepareProblem,
  releaseTargets,
  SYMBOL_FILES,
  symbolUpload,
} from './lib/release.mjs';
import { nextVersion, syncedVersion, updaterManifest, writeVersion } from './lib/versions.mjs';

const DEFAULT_KEY = join(homedir(), '.tauri', 'uberexile-updater.key');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tauri = join(root, 'apps/desktop/src-tauri');

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    bridge: { type: 'boolean', default: false },
    'skip-build': { type: 'boolean', default: false },
    publish: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});
const dry = values['dry-run'];

const fail = (msg) => {
  console.error(`release: ${msg}`);
  process.exit(1);
};
const log = (msg) => console.log(`release: ${msg}`);

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const gitOk = (...args) => {
  try {
    execFileSync('git', args, { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const run = (cmd, args, env) =>
  execFileSync(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    shell: cmd === 'pnpm',
    env: { ...process.env, ...env },
  });

const attempt = (fn) => {
  try {
    return fn();
  } catch (e) {
    fail(e.message);
  }
};
const project = attempt(() => readProject(root));
const version = attempt(() => syncedVersion(root));
const { productName } = JSON.parse(readFileSync(join(tauri, 'tauri.conf.json'), 'utf8'));
const tagExists = (tag) => gitOk('rev-parse', '-q', '--verify', `refs/tags/${tag}`);
const remoteTagExists = (tag) =>
  git('ls-remote', '--tags', `https://github.com/${project.repo}.git`, `refs/tags/${tag}`) !== '';

if (positionals[0] === 'prepare') await prepare(positionals[1]);
else if (positionals.length) fail(`unknown command "${positionals[0]}" (expected prepare)`);
else await release();

async function prepare(spec) {
  if (!spec) fail('usage: pnpm release prepare <patch|minor|major|x.y.z> [--dry-run]');
  const next = attempt(() => nextVersion(version, spec));
  const tag = `v${next}`;
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
  const upstream = gitOk('rev-parse', '--abbrev-ref', '@{u}')
    ? git('rev-parse', '--abbrev-ref', '@{u}')
    : null;
  // Compare with the remote as it is now, not as the last fetch left it.
  if (upstream) git('fetch', '-q', git('config', `branch.${branch}.remote`));
  const count = (range) => (upstream ? Number(git('rev-list', '--count', range)) : 0);
  const problem = prepareProblem(version, next, {
    branch,
    dirty: git('status', '--porcelain') !== '',
    upstream,
    ahead: count('@{u}..HEAD'),
    behind: count('HEAD..@{u}'),
    localTag: tagExists(tag),
    remoteTag: remoteTagExists(tag),
  });
  if (problem) fail(problem);
  const target = notesPath(next);
  if (existsSync(join(root, target))) fail(`${target} already exists.`);
  const { files, text } = collectNotes(root);
  if (!text) fail('docs/releases/unreleased/ has no notes: nothing to release.');
  const bad = notesProblems(text);
  if (bad.length) fail(`fix these release notes first:\n  ${bad.join('\n  ')}`);

  log(`${version} → ${next} on ${branch}, ${files.length} note(s):\n${text}`);
  if (dry) return log(`dry run: would write ${target}, commit and tag ${tag}.`);

  try {
    writeFileSync(join(root, target), `${text}\n`);
    git('rm', '-q', ...files);
    writeVersion(root, next);
    git('add', target, 'apps/desktop/package.json', 'apps/desktop/src-tauri');
    run('git', ['commit', '-q', '-m', `chore(release): ${next}`]);
  } catch (e) {
    // The tree was clean before, so this only drops the half-made release commit.
    git('reset', '-q', '--hard', 'HEAD');
    fail(`the release commit failed, changes undone: ${e.message}`);
  }
  git('tag', '-a', tag, '-m', `${productName} ${next}`);
  log(`committed chore(release): ${next} and tagged ${tag}. Next:`);
  console.log(
    `  git push github ${branch} ${tag}\n  pnpm release${branch === 'master' ? ' --bridge' : ''}`,
  );
}

async function release() {
  const tag = `v${version}`;
  const notes = notesFor(root, version);
  const installer = installerName(productName, version);
  const targets = releaseTargets(project, { bridge: values.bridge, installer });

  if (!dry) {
    if (!notes || notes.preview) fail(`no ${notesPath(version)}. Run pnpm release prepare first.`);
    if (!tagExists(tag)) fail(`no tag ${tag}. Run pnpm release prepare first.`);
    if (git('rev-parse', `${tag}^{commit}`) !== git('rev-parse', 'HEAD'))
      fail(`HEAD is not ${tag}. Check out the tag (or its commit) first.`);
    if (git('status', '--porcelain')) fail('the working tree is not clean.');
    if (!remoteTagExists(tag)) fail(`${tag} is not on ${project.repo} yet. Push it first.`);
    for (const t of targets) {
      const view = spawnSync('gh', ['release', 'view', tag, '--repo', t.repo], {
        encoding: 'utf8',
      });
      if (view.status === 0) fail(`${tag} already exists in ${t.repo}.`);
      // Anything but "not found" (no login, no network) would only fail after the build.
      if (!/release not found/i.test(view.stderr ?? ''))
        fail(`gh could not check ${t.repo}: ${(view.stderr || view.error?.message || '').trim()}`);
    }
  }

  const from = notes?.preview ? `a preview of ${notes.source}` : notes?.source;
  log(`${tag}, notes from ${from ?? 'the default line'}`);
  for (const t of targets)
    log(`target ${t.repo}${t.bridge ? ' (bridge)' : ''}: ${t.assets.join(', ')}`);

  if (!values['skip-build'] && !dry) await build();

  const nsis = join(tauri, 'target/release/bundle/nsis');
  const installerPath = join(nsis, installer);
  const sig = `${installerPath}.sig`;
  const built = existsSync(installerPath) && existsSync(sig);
  if (!built && !dry) fail(`installer or signature missing in ${nsis}. Run without --skip-build.`);

  const text = notes?.text || `${productName} ${version} for Windows 10 and 11.`;
  const manifest = updaterManifest({
    version,
    notes: text,
    pubDate: new Date().toISOString(),
    signature: built ? readFileSync(sig, 'utf8') : '<signature of the built installer>',
    url: installerUrl(project, tag, installer),
  });
  log(`latest.json → ${manifest.platforms['windows-x86_64'].url}`);

  const symbols = symbolUpload(project, process.env);
  if (symbols.skip) log(`crash report symbols: not uploaded (${symbols.skip}).`);
  else log(`crash report symbols: ${SYMBOL_FILES.join(', ')} → ${project.sentryProject}`);

  if (dry) {
    console.log(JSON.stringify(manifest, null, 2));
    return log('dry run: nothing built or uploaded.');
  }

  const dist = join(root, 'apps/desktop/dist');
  if (!existsSync(dist)) fail('no apps/desktop/dist. Run without --skip-build.');
  const leaks = sourceMapLeaks(dist);
  if (leaks.length) fail(`source maps would ship with the app: ${leaks.join(', ')}`);
  if (!symbols.skip) {
    const missing = SYMBOL_FILES.filter((f) => !existsSync(join(tauri, f)));
    if (missing.length) fail(`${missing.join(', ')} missing. Run without --skip-build.`);
    // Through the shell, so an npm install of the CLI (a .cmd shim) works too. The arguments
    // are fixed; the token only travels in the environment.
    const up = spawnSync('sentry', symbols.args, {
      cwd: tauri,
      stdio: 'inherit',
      shell: true,
      env: { ...process.env, ...symbols.env },
    });
    if (up.error || up.status !== 0) {
      const why = up.error ? up.error.message : `sentry exited with ${up.status}; output above`;
      fail(
        `uploading the crash report symbols failed (${why}). Is the sentry CLI on PATH? Fix it, then run again with --skip-build.`,
      );
    }
  }

  const manifestPath = join(nsis, 'latest.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  for (const t of targets) {
    const assets = t.bridge ? [manifestPath] : [installerPath, manifestPath];
    const body = t.bridge
      ? `${text}\n\nThe installer is on https://github.com/${project.repo}/releases/tag/${tag}.`
      : text;
    const args = ['release', 'create', tag, ...assets, '--repo', t.repo];
    args.push('--title', `${productName} ${tag}`, '--notes', body);
    if (!t.bridge) args.push('--verify-tag');
    if (!values.publish) args.push('--draft');
    run('gh', args);
  }
  log(
    values.publish
      ? `${tag} published.`
      : `draft ${tag} created. Publish it on ${project.repo}${values.bridge ? ` first, then on ${project.legacyReleasesRepo}` : ''}.`,
  );
}

/** Signs a throwaway file, so a wrong password fails now and not after a 5-minute build. */
function checkSigningKey(signEnv) {
  const dir = mkdtempSync(join(tmpdir(), 'uberexile-sign-'));
  const probe = join(dir, 'probe.txt');
  writeFileSync(probe, 'probe');
  try {
    execFileSync('pnpm', ['-F', '@uberexile/desktop', 'tauri', 'signer', 'sign', `"${probe}"`], {
      cwd: root,
      stdio: 'ignore',
      shell: true,
      env: { ...process.env, ...signEnv },
    });
  } catch {
    fail('could not sign with the key: wrong password, or the key file is damaged.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function build() {
  const key = process.env.TAURI_SIGNING_PRIVATE_KEY || (existsSync(DEFAULT_KEY) && DEFAULT_KEY);
  if (!key) fail(`no signing key. Set TAURI_SIGNING_PRIVATE_KEY or create ${DEFAULT_KEY}.`);
  const keyText = existsSync(key) ? readFileSync(key, 'utf8').trim() : key;
  let password = process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD;
  if (password === undefined) {
    password = await askHidden('release: signing key password (Enter for none): ');
    if (password === null)
      fail('no terminal to ask for the password: set TAURI_SIGNING_PRIVATE_KEY_PASSWORD.');
  }
  const signEnv = {
    TAURI_SIGNING_PRIVATE_KEY: keyText,
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: password,
  };
  checkSigningKey(signEnv);
  const overlay = join(tauri, 'tauri.updater.conf.json');
  run('pnpm', ['-F', '@uberexile/desktop', 'tauri', 'build', '--config', `"${overlay}"`], signEnv);
}
