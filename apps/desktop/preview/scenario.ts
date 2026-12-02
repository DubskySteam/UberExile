// Preview scenarios: what the fake Rust side reports. Pick one with `?scenario=<name>`:
//   live   (default) PoE1 running and focused; the log replays synthetic zone and trade lines
//   fresh  first start: nothing configured, no game
// All data is synthetic (the same fixtures `pnpm sim:log` and the domain tests use).

import ring from '../../../packages/domain/fixtures/poe1/items/syn-rare-ring-advanced.txt?raw';
import trade from '../../../packages/domain/fixtures/poe1/logs/scenarios/trade.txt?raw';
import zones from '../../../packages/domain/fixtures/poe1/logs/scenarios/zones.txt?raw';
import type { GameWindow, LogTailState } from '../src/core/ipc/bindings';
import { emitEvent } from './bus';

export const SCENARIOS = ['live', 'fresh'] as const;
export type ScenarioName = (typeof SCENARIOS)[number];

const asked = new URLSearchParams(location.search).get('scenario');
export const scenarioName: ScenarioName = asked === 'fresh' ? 'fresh' : 'live';
const live = scenarioName === 'live';

const GAME_DIR = 'C:\\Games\\Path of Exile';
const LOG_PATH = `${GAME_DIR}\\logs\\Client.txt`;
const REPLAY_MS = 700;

/** settings.json content to start with; `null` = first start. */
export const seedSettings = live
  ? {
      clientLogPath: LOG_PATH,
      characterName: 'Exile',
      leagues: { poe1: 'Standard' },
      gameExePaths: { poe1: `${GAME_DIR}\\PathOfExile.exe` },
    }
  : null;

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) =>
  `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** Scenario messages (`sim:log` format) as Client.txt lines stamped now. */
function toLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((msg, i) => {
      const debug = msg.startsWith('[DEBUG] ');
      const body = debug ? msg.slice(8) : msg;
      return `${stamp(new Date())} ${1000 + i} 5f3e9a1c [${debug ? 'DEBUG' : 'INFO'} Client 4242] ${body}`;
    });
}

let replay: ReturnType<typeof setInterval> | undefined;
let probe: ReturnType<typeof setInterval> | undefined;
let probeRun = 0;

function setLogTail(state: LogTailState) {
  scenario.logTail = state;
  emitEvent('logTailState', state);
}

export const scenario = {
  gameWindow: (live
    ? {
        state: 'focused',
        game: 'poe1',
        clientRect: { x: 0, y: 0, width: 1920, height: 1080 },
        exePath: `${GAME_DIR}\\PathOfExile.exe`,
      }
    : { state: 'notRunning', game: null, clientRect: null, exePath: null }) satisfies GameWindow,
  exePath: `${GAME_DIR}\\PathOfExile.exe`,
  logPath: live ? LOG_PATH : null,
  logTail: { state: 'stopped', path: null, error: null } as LogTailState,
  copiedItem: live ? ring.replace(/\r\n/g, '\n') : null,

  startLog(path: string) {
    this.stopLog();
    setLogTail({ state: 'watching', path, error: null });
    if (!live) return;
    const queue = [...toLines(zones), ...toLines(trade)];
    replay = setInterval(() => {
      const line = queue.shift();
      if (line) emitEvent('logLines', { lines: [line] });
      else clearInterval(replay);
    }, REPLAY_MS);
  },
  stopLog() {
    clearInterval(replay);
    replay = undefined;
    if (this.logTail.state !== 'stopped') setLogTail({ state: 'stopped', path: null, error: null });
  },

  probe(_target: string, seconds: number) {
    this.stopProbe();
    const run = ++probeRun;
    let seq = 0;
    probe = setInterval(() => {
      if (seq >= seconds) {
        clearInterval(probe);
        emitEvent('netProbeDone', { run, completed: true });
        return;
      }
      const rttMs = seq % 9 === 8 ? null : 38 + Math.round(Math.random() * 14);
      emitEvent('netProbeSample', { run, seq: seq++, rttMs });
    }, 1000);
    return run;
  },
  stopProbe() {
    if (probe === undefined) return;
    clearInterval(probe);
    probe = undefined;
    emitEvent('netProbeDone', { run: probeRun, completed: false });
  },
};
