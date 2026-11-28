#!/usr/bin/env node
// Keeps the app version in sync across package.json, Cargo.toml/.lock and tauri.conf.json.
//   pnpm version:set <patch|minor|major|x.y.z>   set the new version everywhere
//   pnpm version:set --check                    fail if the files disagree
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextVersion, readVersions, syncedVersion, writeVersion } from './lib/versions.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];

try {
  if (!arg || arg === '--check') {
    console.log(`version: ${syncedVersion(root)} (in sync)`);
  } else {
    const current = syncedVersion(root);
    const next = nextVersion(current, arg);
    writeVersion(root, next);
    console.log(`version: ${current} → ${next}`, readVersions(root));
  }
} catch (e) {
  console.error(`version: ${e.message}`);
  process.exit(1);
}
