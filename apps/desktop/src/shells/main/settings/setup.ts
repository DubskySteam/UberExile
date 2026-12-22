// Settings → General, "Your setup": one tile per thing the app needs, and one line on what to do
// first (or that everything works). Pure, so the words are tested without the stores.
import { GAME_LABEL, type GameId } from '@uberexile/domain';
import type { LogTailState } from '@/core/ipc';
import type { UpdateStatus } from '../update/updater';

export type SetupTone = 'success' | 'accent' | 'muted' | 'danger';

export interface SetupTile {
  label: string;
  value: string;
  note: string;
  tone: SetupTone;
  /** The value says something is off or not there yet: drawn grey. */
  dim?: boolean;
}

export interface SetupInput {
  log: LogTailState['state'];
  game: GameId;
  window: 'focused' | 'background' | 'notRunning';
  version: string;
  update: UpdateStatus;
  /** The version an available update brings. */
  newVersion: string | null;
  /** The show-or-hide overlay key, as shown to the player; null when it has none. */
  overlayKey: string | null;
  crashReports: boolean;
  /** Bytes the app stores and the leagues it holds data for, or that it is reading or failed. */
  data: { bytes: string; leagues: number } | 'reading' | 'failed';
}

const LOG: Record<SetupInput['log'], [string, string, SetupTone]> = {
  watching: ['Found', 'watched', 'success'],
  missing: ['Not found', 'set its path', 'danger'],
  error: ["Can't read", 'see Game & log', 'danger'],
  stopped: ['Not watched', 'log stopped', 'muted'],
};

const WINDOW: Record<SetupInput['window'], [string, SetupTone]> = {
  focused: ['in focus', 'success'],
  background: ['in background', 'accent'],
  notRunning: ['not running', 'muted'],
};

const UPDATE: Record<UpdateStatus, [string, SetupTone]> = {
  idle: ['not checked yet', 'muted'],
  checking: ['checking', 'muted'],
  current: ['the latest', 'success'],
  available: ['update ready', 'accent'],
  installing: ['installing', 'accent'],
  error: ["couldn't check", 'danger'],
};

function dataTile(data: SetupInput['data']): SetupTile {
  const label = 'Data on this PC';
  if (data === 'reading') return { label, value: '…', note: 'reading', tone: 'muted', dim: true };
  if (data === 'failed') return { label, value: "Can't read", note: 'see Data', tone: 'danger' };
  const note = data.leagues === 1 ? '1 league' : `${data.leagues} leagues`;
  return { label, value: data.bytes, note, tone: 'success' };
}

export function setupTiles(s: SetupInput): SetupTile[] {
  const [logValue, logNote, logTone] = LOG[s.log];
  const [windowNote, windowTone] = WINDOW[s.window];
  const [updateNote, updateTone] = UPDATE[s.update];
  return [
    {
      label: 'Client.txt',
      value: logValue,
      note: logNote,
      tone: logTone,
      dim: s.log === 'stopped',
    },
    { label: 'Game', value: GAME_LABEL[s.game], note: windowNote, tone: windowTone },
    {
      label: 'Version',
      value: s.version || '–',
      note: s.update === 'available' && s.newVersion ? `${s.newVersion} is ready` : updateNote,
      tone: updateTone,
    },
    s.overlayKey
      ? { label: 'Overlay key', value: s.overlayKey, note: 'show or hide', tone: 'success' }
      : {
          label: 'Overlay key',
          value: 'None',
          note: 'set one in Hotkeys',
          tone: 'muted',
          dim: true,
        },
    s.crashReports
      ? { label: 'Crash reports', value: 'On', note: 'sent when it crashes', tone: 'success' }
      : { label: 'Crash reports', value: 'Off', note: 'nothing is sent', tone: 'muted', dim: true },
    dataTile(s.data),
  ];
}

/** `just now`, `12 seconds ago`, `1 minute ago`, `3 hours ago`, `2 days ago`. */
export function agoWords(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const unit = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`} ago`;
  if (s < 5) return 'just now';
  if (s < 60) return unit(s, 'second');
  const m = Math.floor(s / 60);
  if (m < 60) return unit(m, 'minute');
  const h = Math.floor(m / 60);
  return h < 24 ? unit(h, 'hour') : unit(Math.floor(h / 24), 'day');
}

/** The first thing to fix, else that everything works and when the log last moved. */
export function setupInsight(s: SetupInput, lastLineAt: number | null, now: number): string {
  if (s.log === 'missing') return "Client.txt wasn't found. Set its path in Game & log.";
  if (s.log === 'error') return "Client.txt can't be read. Game & log says why.";
  if (s.log === 'stopped') return "Client.txt isn't watched yet. Check its path in Game & log.";
  if (s.update === 'available' && s.newVersion) {
    return `Version ${s.newVersion} is ready to install in Updates.`;
  }
  if (lastLineAt === null)
    return 'Everything works. No log line has arrived since the app started.';
  return `Everything works. The last log line arrived ${agoWords(now - lastLineAt)}.`;
}
