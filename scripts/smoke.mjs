#!/usr/bin/env node
// Startup smoke test: launches the built app with UBEREXILE_SMOKE=1 in a few start-up situations
// and checks that it boots fully and exits on its own. The app runs under its own identifier
// (app.uberexile.desktop.smoke), so it never touches the player's settings, logs or webview data,
// and a running UberExile doesn't get in the way.
//
//   node scripts/smoke.mjs              reuse the debug build if there is one, else build it
//   node scripts/smoke.mjs --build      always build first (pnpm tauri build --debug --no-bundle)
//   node scripts/smoke.mjs --release    the release build instead (what players run; CI uses it)
//   node scripts/smoke.mjs --repeat 3   start each scenario 3 times
//
// Start-up order bugs are races: the 0.12.1 launch crash showed in about 2 of 5 starts of a release
// build and never in a debug build, so CI starts the release build several times.
//
// Exit codes of the app in smoke mode: 0 ready, 101 panic, 102 a window crashed, 103 a boot
// service failed, 104 no ready signal in time.

import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DESKTOP = join(ROOT, 'apps/desktop');
const RELEASE = process.argv.includes('--release');
const repeatAt = process.argv.indexOf('--repeat');
const REPEAT =
  repeatAt >= 0 ? Math.max(1, Number.parseInt(process.argv[repeatAt + 1], 10) || 1) : 1;
const EXE = join(DESKTOP, `src-tauri/target/${RELEASE ? 'release' : 'debug'}/uberexile.exe`);
const OUT = join(DESKTOP, 'test-results/smoke');
const IDENTIFIER = 'app.uberexile.desktop.smoke';
const TIMEOUT_MS = 90_000;

const EXIT_REASONS = {
  101: 'a panic',
  102: 'a window crashed',
  103: 'a boot service failed',
  104: 'no ready signal in time',
};

/** Each scenario starts from an empty data folder; `settings` is written as settings.json. */
const SCENARIOS = [
  { name: 'clean', settings: null },
  { name: 'corrupt-settings', settings: '{ "app": { "game": "poe1", ' },
  {
    name: 'missing-client-txt',
    // Starts the log tail on a file that isn't there, so its first events are sent at launch.
    settings: JSON.stringify({
      app: { clientLogPath: 'C:\\UberExile-smoke\\missing\\Client.txt' },
    }),
  },
];

function dataDirs() {
  const { APPDATA, LOCALAPPDATA } = process.env;
  if (!APPDATA || !LOCALAPPDATA) throw new Error('APPDATA / LOCALAPPDATA not set');
  return { roaming: join(APPDATA, IDENTIFIER), local: join(LOCALAPPDATA, IDENTIFIER) };
}

function build() {
  console.log(`smoke: building the ${RELEASE ? 'release' : 'debug'} app (frontend embedded)…`);
  const cmd = `pnpm -F @uberexile/desktop tauri build --no-bundle${RELEASE ? '' : ' --debug'}`;
  const r = spawnSync(cmd, { cwd: ROOT, stdio: 'inherit', shell: true });
  if (r.status !== 0) throw new Error(`build failed (exit ${r.status})`);
}

/** Runs the app once; resolves with its exit code, or null when it was killed after the timeout. */
function launch() {
  return new Promise((resolveRun) => {
    const child = spawn(EXE, [], {
      env: { ...process.env, UBEREXILE_SMOKE: '1' },
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    const timer = setTimeout(() => {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      resolveRun(null);
    }, TIMEOUT_MS);
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolveRun(code);
    });
  });
}

async function run(scenario, name) {
  const dirs = dataDirs();
  rmSync(dirs.roaming, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  rmSync(dirs.local, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  if (scenario.settings !== null) {
    mkdirSync(dirs.roaming, { recursive: true });
    writeFileSync(join(dirs.roaming, 'settings.json'), scenario.settings);
  }

  const started = Date.now();
  const code = await launch();
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  const log = join(dirs.local, 'logs', 'UberExile.log');
  if (existsSync(log)) copyFileSync(log, join(OUT, `${name}.log`));

  if (code === 0) {
    console.log(`smoke: ${name} ok (${seconds} s)`);
    return true;
  }
  const why =
    code === null ? `killed after ${TIMEOUT_MS / 1000} s` : (EXIT_REASONS[code] ?? `exit ${code}`);
  console.error(`smoke: ${name} FAILED: ${why}. Log: ${join(OUT, `${name}.log`)}`);
  return false;
}

async function main() {
  if (process.platform !== 'win32') {
    console.log('smoke: Windows only, skipped');
    return;
  }
  if (process.argv.includes('--build') || !existsSync(EXE)) build();
  rmSync(OUT, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  mkdirSync(OUT, { recursive: true });

  let failed = 0;
  let runs = 0;
  // One at a time: the app is single-instance per identifier.
  for (const s of SCENARIOS) {
    for (let i = 1; i <= REPEAT; i++) {
      runs++;
      if (!(await run(s, REPEAT > 1 ? `${s.name}-${i}` : s.name))) failed++;
    }
  }

  const dirs = dataDirs();
  rmSync(dirs.roaming, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  rmSync(dirs.local, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  if (failed) {
    console.error(`smoke: ${failed} of ${runs} starts failed`);
    process.exit(1);
  }
  console.log(`smoke: all ${runs} starts passed`);
}

main().catch((e) => {
  console.error('smoke:', e instanceof Error ? e.message : e);
  process.exit(1);
});
