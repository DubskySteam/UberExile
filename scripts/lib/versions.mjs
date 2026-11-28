// Version sync for the desktop app: package.json, Cargo.toml (+ Cargo.lock) and
// tauri.conf.json must carry the same version, because the updater compares against it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const CARGO_PKG = /(\[package\][^[]*?\nversion = ")([^"]+)(")/;
const LOCK_PKG = /(\[\[package\]\]\nname = "uberexile"\nversion = ")([^"]+)(")/;

/** `patch` | `minor` | `major` or an explicit `x.y.z`. Throws on anything else. */
export function nextVersion(current, spec) {
  if (SEMVER.test(spec)) return spec;
  const m = SEMVER.exec(current);
  if (!m) throw new Error(`current version "${current}" is not x.y.z`);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (spec === 'major') return `${major + 1}.0.0`;
  if (spec === 'minor') return `${major}.${minor + 1}.0`;
  if (spec === 'patch') return `${major}.${minor}.${patch + 1}`;
  throw new Error(`"${spec}" is not patch, minor, major or x.y.z`);
}

const files = (root) => {
  const desktop = join(root, 'apps/desktop');
  return {
    pkg: join(desktop, 'package.json'),
    cargo: join(desktop, 'src-tauri/Cargo.toml'),
    lock: join(desktop, 'src-tauri/Cargo.lock'),
    tauri: join(desktop, 'src-tauri/tauri.conf.json'),
  };
};

const read = (p) => readFileSync(p, 'utf8');

/** Versions as written in each file; `null` when the file has no recognisable version. */
export function readVersions(root) {
  const f = files(root);
  return {
    'package.json': JSON.parse(read(f.pkg)).version ?? null,
    'Cargo.toml': CARGO_PKG.exec(read(f.cargo))?.[2] ?? null,
    'Cargo.lock': LOCK_PKG.exec(read(f.lock))?.[2] ?? null,
    'tauri.conf.json': JSON.parse(read(f.tauri)).version ?? null,
  };
}

/** The shared version, or throws listing every file when they disagree. */
export function syncedVersion(root) {
  const v = readVersions(root);
  const distinct = new Set(Object.values(v));
  if (distinct.size !== 1 || distinct.has(null)) {
    const list = Object.entries(v)
      .map(([k, x]) => `${k}=${x}`)
      .join(', ');
    throw new Error(`versions out of sync: ${list}. Run pnpm version:set <x.y.z>.`);
  }
  return [...distinct][0];
}

const replaceOrThrow = (text, re, version, name) => {
  if (!re.test(text)) throw new Error(`no version found in ${name}`);
  return text.replace(re, `$1${version}$3`);
};

/** Writes `version` into all four files. Text edits only, so formatting is kept. */
export function writeVersion(root, version) {
  if (!SEMVER.test(version)) throw new Error(`"${version}" is not x.y.z`);
  const f = files(root);
  const jsonVersion = /("version":\s*")([^"]+)(")/;
  writeFileSync(f.pkg, replaceOrThrow(read(f.pkg), jsonVersion, version, 'package.json'));
  writeFileSync(f.tauri, replaceOrThrow(read(f.tauri), jsonVersion, version, 'tauri.conf.json'));
  writeFileSync(f.cargo, replaceOrThrow(read(f.cargo), CARGO_PKG, version, 'Cargo.toml'));
  writeFileSync(f.lock, replaceOrThrow(read(f.lock), LOCK_PKG, version, 'Cargo.lock'));
}

/**
 * The updater's static `latest.json` (tauri-plugin-updater v2 format). `signature` is the
 * content of the installer's `.sig` file, `url` the public download URL of the installer.
 */
export function updaterManifest({ version, notes, pubDate, signature, url }) {
  const platform = { signature: signature.trim(), url };
  return {
    version,
    notes,
    pub_date: pubDate,
    platforms: { 'windows-x86_64': platform, 'windows-x86_64-nsis': platform },
  };
}
