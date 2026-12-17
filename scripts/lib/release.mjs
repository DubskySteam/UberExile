// Pure helpers for `pnpm release`: release notes, version and branch rules, upload targets.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const UNRELEASED = 'docs/releases/unreleased';
export const notesPath = (version) => `docs/releases/${version}.md`;

/** The fragments in docs/releases/unreleased (sorted by name) and their bullets joined. */
export function collectNotes(root) {
  const dir = join(root, UNRELEASED);
  const files = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith('.md'))
        .sort()
        .map((f) => `${UNRELEASED}/${f}`)
    : [];
  const parts = files.map((f) => readFileSync(join(root, f), 'utf8').trim()).filter(Boolean);
  return { files, text: parts.join('\n') };
}

/**
 * The notes of `version`: its gathered file once `pnpm release prepare` ran, otherwise a preview
 * from the unreleased fragments. `null` when there are none.
 */
export function notesFor(root, version) {
  const file = notesPath(version);
  if (existsSync(join(root, file))) {
    return { source: file, text: readFileSync(join(root, file), 'utf8').trim() };
  }
  const { files, text } = collectNotes(root);
  return text ? { source: `${files.length} unreleased fragment(s)`, text, preview: true } : null;
}

const parse = (v) => v.split('.').map(Number);

/** <0, 0 or >0, like a sort comparator. Both must be x.y.z. */
export function compareVersions(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const RELEASE_BRANCH = /^release\/(\d+)\.(\d+)$/;

/**
 * Why `next` can't be released from `branch`, or `null` when it can. `master` releases any
 * higher version; `release/x.y` only patch versions of x.y.
 */
export function branchProblem(branch, current, next) {
  if (compareVersions(next, current) <= 0) return `${next} is not higher than ${current}`;
  if (branch === 'master') return null;
  const m = RELEASE_BRANCH.exec(branch);
  if (!m) return `releases are made on master or release/<major>.<minor>, not on "${branch}"`;
  if (!next.startsWith(`${m[1]}.${m[2]}.`)) return `${branch} only ships ${m[1]}.${m[2]}.x`;
  return null;
}

/**
 * Why `pnpm release prepare` must stop, or `null`. `git` is what the script read after fetching:
 * `{ branch, dirty, upstream, ahead, behind, localTag, remoteTag }`.
 */
export function prepareProblem(current, next, git) {
  const problem = branchProblem(git.branch, current, next);
  if (problem) return problem;
  if (git.dirty) return 'the working tree is not clean. Commit or stash first.';
  if (!git.upstream) return `${git.branch} has no upstream to compare with.`;
  if (git.ahead)
    return `${git.branch} has ${git.ahead} commit(s) not on ${git.upstream}. Push or drop them first.`;
  if (git.behind)
    return `${git.branch} is ${git.behind} commit(s) behind ${git.upstream}. Pull first.`;
  if (git.localTag || git.remoteTag) return `tag v${next} already exists.`;
  return null;
}

const NOTE_CHECKS = [
  [/^(?!- \S)/, 'is not a "- " bullet'],
  [/\b[A-Z]{2,6}-\d{2,3}\b/, 'looks like it cites a task id'],
  [/\bADR[- ]?\d|\binternal\//, 'points at internal docs'],
];

/** One message per release-note line that players shouldn't see as is. */
export function notesProblems(text) {
  const out = [];
  for (const line of text.split('\n').filter((l) => l.trim())) {
    for (const [re, why] of NOTE_CHECKS) if (re.test(line)) out.push(`"${line}" ${why}`);
  }
  return out;
}

export const installerName = (productName, version) => `${productName}_${version}_x64-setup.exe`;

/** Where the updater downloads the installer: always this repo, also from the bridge. */
export const installerUrl = (project, tag, installer) =>
  `https://github.com/${project.repo}/releases/download/${tag}/${installer}`;

/**
 * The GitHub releases to create. This repo gets the installer and latest.json; with `bridge`
 * the companion repo gets latest.json only, so 0.6 installs (whose updater still asks there)
 * find the new version and download it from here.
 */
export function releaseTargets(project, { bridge, installer }) {
  const out = [{ repo: project.repo, assets: [installer, 'latest.json'], bridge: false }];
  if (bridge) out.push({ repo: project.legacyReleasesRepo, assets: ['latest.json'], bridge: true });
  return out;
}

/** The Rust debug files of a release build, relative to src-tauri: the exe and its PDB. */
export const SYMBOL_FILES = ['target/release/uberexile.exe', 'target/release/uberexile.pdb'];

/**
 * How `pnpm release` uploads the Rust symbols, so crash reports show function names and lines:
 * `{ skip }` with the reason when it can't, else the `sentry` arguments and the environment to add.
 * The token stays in the environment and is never printed; the stored `sentry` login is ignored
 * (`SENTRY_FORCE_ENV_TOKEN`), so the upload never runs with a personal token by accident.
 */
export function symbolUpload(project, env) {
  if (!project.sentryProject) return { skip: 'no package.json#uberexile.sentryProject' };
  if (!env.SENTRY_AUTH_TOKEN) return { skip: 'SENTRY_AUTH_TOKEN is not set' };
  const [org, name] = project.sentryProject.split('/');
  return {
    args: ['debug-files', 'upload', '--type', 'pe', '--type', 'pdb', ...SYMBOL_FILES],
    env: { SENTRY_ORG: org, SENTRY_PROJECT: name, SENTRY_FORCE_ENV_TOKEN: '1' },
  };
}
