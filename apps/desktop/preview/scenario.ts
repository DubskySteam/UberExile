// Preview scenarios: what the fake Rust side reports. Pick one with `?scenario=<name>`:
//   live   (default) PoE1 running and focused; the log replays synthetic zone and trade lines
//   fresh  first start: nothing configured, no game
//   showcase  live plus every tool in use (showcase.ts), for the screenshots
//   poe2   live, with Path of Exile 2 running (the app follows it)
// All data is synthetic (the same fixtures `pnpm sim:log` and the domain tests use).

import type { GameId } from '@uberexile/domain';
import ring from '../../../packages/domain/fixtures/poe1/items/syn-rare-ring-advanced.txt?raw';
import trade from '../../../packages/domain/fixtures/poe1/logs/scenarios/trade.txt?raw';
import zones from '../../../packages/domain/fixtures/poe1/logs/scenarios/zones.txt?raw';
import crossbow from '../../../packages/domain/fixtures/poe2/items/syn-rare-crossbow-advanced.txt?raw';
import zones2 from '../../../packages/domain/fixtures/poe2/logs/scenarios/zones.txt?raw';
import type { GameWindow, LogTailState } from '../src/core/ipc/bindings';
import { emitEvent } from './bus';
import { SCENARIOS, type ScenarioName } from './scenarios';
import { type LogStep, showcaseLog } from './showcase';

const asked = new URLSearchParams(location.search).get('scenario');
export const scenarioName: ScenarioName = SCENARIOS.find((s) => s === asked) ?? 'live';
const live = scenarioName !== 'fresh';
const game: GameId = scenarioName === 'poe2' ? 'poe2' : 'poe1';

const GAME_DIR = game === 'poe2' ? 'C:\\Games\\Path of Exile 2' : 'C:\\Games\\Path of Exile';
const GAME_EXE = `${GAME_DIR}\\${game === 'poe2' ? 'PathOfExileSteam.exe' : 'PathOfExile.exe'}`;
const LOG_PATH = `${GAME_DIR}\\logs\\Client.txt`;
const REPLAY_MS = 700;

/** settings.json content to start with; `null` = first start. */
export const seedSettings = live
  ? {
      clientLogPath: LOG_PATH,
      characterNames: { poe1: 'Exile', poe2: 'Exile' },
      game,
      leagues: { [game]: 'Standard' },
      gameExePaths: { [game]: GAME_EXE },
    }
  : null;

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) =>
  `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** A scenario message (`sim:log` format) as a Client.txt line stamped now. */
function toLine(msg: string, i: number): string {
  const debug = msg.startsWith('[DEBUG] ');
  const body = debug ? msg.slice(8) : msg;
  return `${stamp(new Date())} ${1000 + i} 5f3e9a1c [${debug ? 'DEBUG' : 'INFO'} Client 4242] ${body}`;
}

/** Messages of a `sim:log` scenario file, one every REPLAY_MS. */
const steps = (text: string): LogStep[] =>
  text
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'))
    .map((msg) => ({ afterMs: REPLAY_MS, msg }));

let replay: ReturnType<typeof setTimeout> | undefined;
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
        game,
        clientRect: { x: 0, y: 0, width: 1920, height: 1080 },
        exePath: GAME_EXE,
      }
    : { state: 'notRunning', game: null, clientRect: null, exePath: null }) satisfies GameWindow,
  exePath: GAME_EXE,
  logPath: live ? LOG_PATH : null,
  logTail: { state: 'stopped', path: null, error: null } as LogTailState,
  copiedItem: live ? (game === 'poe2' ? crossbow : ring).replace(/\r\n/g, '\n') : null,

  startLog(path: string) {
    this.stopLog();
    setLogTail({ state: 'watching', path, error: null });
    if (!live) return;
    const queue =
      scenarioName === 'showcase'
        ? showcaseLog()
        : game === 'poe2'
          ? steps(zones2)
          : [...steps(zones), ...steps(trade)];
    let i = 0;
    const next = () => {
      const step = queue[i];
      if (!step) return;
      replay = setTimeout(() => {
        emitEvent('logLines', { lines: [toLine(step.msg, i++)] });
        next();
      }, step.afterMs);
    };
    next();
  },
  stopLog() {
    clearTimeout(replay);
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
