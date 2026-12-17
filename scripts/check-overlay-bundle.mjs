#!/usr/bin/env node
// Overlay size budget. The overlay webview must not load main-window code; legacy's
// overlay pulled a 996 KB shared chunk. The boundary check guards imports; this guards the build.
// Run after `pnpm -F @uberexile/desktop build:web` (reads dist/.vite/manifest.json). It also fails
// when a source map would ship with the app.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entryBytes, sourceMapLeaks } from './lib/bundle.mjs';

/**
 * Raw JS bytes the overlay entry may load. Raise only with a reason. With React + react-dom
 * (≈ 190 KB) and the widgets of all eight tools the overlay measured ≈ 295 KB; 350 KB leaves room
 * for a widget or two, while a leak of main-window or domain-barrel code (≈ 100 KB and up) still
 * trips it.
 */
export const OVERLAY_BUDGET = 350 * 1024;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'apps/desktop/dist');
const manifestPath = join(dist, '.vite/manifest.json');

if (!existsSync(manifestPath)) {
  console.error(
    'overlay-bundle: no build manifest; run `pnpm -F @uberexile/desktop build:web` first',
  );
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const size = (file) => statSync(join(dist, file)).size;
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;

const overlay = entryBytes(manifest, 'overlay.html', size);
const main = entryBytes(manifest, 'index.html', size);
console.log(
  `overlay-bundle: overlay ${kb(overlay)} (budget ${kb(OVERLAY_BUDGET)}), main ${kb(main)}`,
);
if (overlay > OVERLAY_BUDGET) {
  console.error('overlay-bundle: over budget; an overlay import probably reaches main-window code');
  process.exit(1);
}
const leaks = sourceMapLeaks(dist);
if (leaks.length) {
  console.error(`overlay-bundle: source maps would ship with the app:\n  ${leaks.join('\n  ')}`);
  process.exit(1);
}
