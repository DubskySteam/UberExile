import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  nextVersion,
  readVersions,
  syncedVersion,
  updaterManifest,
  writeVersion,
} from './versions.mjs';

const CARGO = `[package]\nname = "uberexile"\nversion = "0.3.0"\nedition = "2024"\n\n[dependencies]\nlog = { version = "0.4.35" }\n`;
const LOCK = `[[package]]\nname = "log"\nversion = "0.4.35"\n\n[[package]]\nname = "uberexile"\nversion = "0.3.0"\ndependencies = []\n`;

function fakeRepo(version = '0.3.0') {
  const root = mkdtempSync(join(tmpdir(), 'uberexile-versions-'));
  const tauri = join(root, 'apps/desktop/src-tauri');
  mkdirSync(tauri, { recursive: true });
  writeFileSync(
    join(root, 'apps/desktop/package.json'),
    `{\n  "name": "x",\n  "version": "${version}"\n}\n`,
  );
  writeFileSync(
    join(tauri, 'tauri.conf.json'),
    `{\n  "productName": "UberExile",\n  "version": "${version}"\n}\n`,
  );
  writeFileSync(join(tauri, 'Cargo.toml'), CARGO);
  writeFileSync(join(tauri, 'Cargo.lock'), LOCK);
  return root;
}

test('nextVersion bumps or accepts an explicit version', () => {
  assert.equal(nextVersion('0.3.9', 'patch'), '0.3.10');
  assert.equal(nextVersion('0.3.9', 'minor'), '0.4.0');
  assert.equal(nextVersion('0.3.9', 'major'), '1.0.0');
  assert.equal(nextVersion('0.3.9', '2.0.1'), '2.0.1');
  assert.throws(() => nextVersion('0.3.9', 'v1'));
  assert.throws(() => nextVersion('0.3', 'patch'));
});

test('writeVersion updates all four files and only the app entries', () => {
  const root = fakeRepo();
  assert.equal(syncedVersion(root), '0.3.0');
  writeVersion(root, '0.4.0');
  assert.deepEqual(new Set(Object.values(readVersions(root))), new Set(['0.4.0']));
  const tauri = join(root, 'apps/desktop/src-tauri');
  assert.match(readFileSync(join(tauri, 'Cargo.lock'), 'utf8'), /name = "log"\nversion = "0.4.35"/);
  assert.match(readFileSync(join(tauri, 'Cargo.toml'), 'utf8'), /log = \{ version = "0.4.35" \}/);
  assert.throws(() => writeVersion(root, 'latest'));
});

test('syncedVersion names every file when they disagree', () => {
  const root = fakeRepo();
  writeFileSync(join(root, 'apps/desktop/package.json'), '{ "version": "0.2.0" }');
  assert.throws(() => syncedVersion(root), /package\.json=0\.2\.0.*tauri\.conf\.json=0\.3\.0/);
});

test('updaterManifest has both Windows platform keys and a trimmed signature', () => {
  const m = updaterManifest({
    version: '0.4.0',
    notes: 'n',
    pubDate: '2026-11-26T00:00:00.000Z',
    signature: 'c2ln\n',
    url: 'https://example.test/a.exe',
  });
  assert.equal(m.platforms['windows-x86_64'].signature, 'c2ln');
  assert.deepEqual(m.platforms['windows-x86_64-nsis'], m.platforms['windows-x86_64']);
  assert.equal(m.pub_date, '2026-11-26T00:00:00.000Z');
});
