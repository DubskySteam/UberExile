// Settings → General: "Your setup", the page's answer. Each tile reads a store the app keeps
// anyway; only the data size is read from disk, once when the card shows.
import { useEffect, useState } from 'react';
import {
  formatBytes,
  storageRows,
  storageUsage,
  totalBytes,
  useLeagueData,
} from '@/core/data/main';
import { useGameWindow } from '@/core/game';
import { formatAccelerator, TOGGLE_OVERLAY_ACTION } from '@/core/hotkeys';
import { commands } from '@/core/ipc';
import { useLogFeed, useLogTail } from '@/core/log';
import { useSettings } from '@/core/settings';
import { AnswerCard, cn, Insight } from '@/shared/ui';
import { useUpdater } from '../update/updater';
import { type SetupInput, type SetupTone, setupInsight, setupTiles } from './setup';

const DOT: Record<SetupTone, string> = {
  success: 'bg-success',
  accent: 'bg-accent',
  muted: 'bg-muted',
  danger: 'bg-danger',
};

/** The app version, asked once. */
function useVersion(): string {
  const [version, setVersion] = useState('');
  useEffect(() => {
    commands
      .appInfo()
      .then((i) => setVersion(i.version))
      .catch((e: unknown) => console.error('settings: reading the version failed', e));
  }, []);
  return version;
}

/** Bytes stored and the leagues of the current game with data, read when the card shows. */
function useDataSize(): SetupInput['data'] {
  const game = useSettings((s) => s.settings.game);
  const sources = useLeagueData((s) => s.sources);
  const [bytes, setBytes] = useState<string>('reading');
  useEffect(() => {
    let live = true;
    storageUsage()
      .then((entries) => {
        if (live) setBytes(formatBytes(totalBytes(storageRows(entries, {}))));
      })
      .catch((e: unknown) => {
        console.error('settings: reading the data size failed', e);
        if (live) setBytes('failed');
      });
    return () => {
      live = false;
    };
  }, []);
  if (bytes === 'reading' || bytes === 'failed') return bytes;
  const leagues = new Set(
    Object.values(sources).flatMap((s) => s?.leagues(game).map((l) => l.league) ?? []),
  );
  return { bytes, leagues: leagues.size };
}

/** A clock for "arrived N seconds ago", ticking while the card shows. */
function useNow(stepMs: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), stepMs);
    return () => clearInterval(id);
  }, [stepMs]);
  return now;
}

export function SetupCard() {
  const settings = useSettings((s) => s.settings);
  const log = useLogTail((s) => s.state);
  const lastLineAt = useLogFeed((s) => s.lastLineAt);
  const gameWindow = useGameWindow((s) => s.state);
  const update = useUpdater((s) => s.status);
  const newVersion = useUpdater((s) => s.version);
  const version = useVersion();
  const data = useDataSize();
  const now = useNow(5_000);

  const raw = Object.hasOwn(settings.hotkeys, TOGGLE_OVERLAY_ACTION)
    ? settings.hotkeys[TOGGLE_OVERLAY_ACTION]
    : settings.overlayHotkey;
  const input: SetupInput = {
    log,
    game: settings.game,
    window: gameWindow,
    version,
    update,
    newVersion,
    overlayKey: raw ? formatAccelerator(raw) : null,
    crashReports: settings.diagnostics.crashReports,
    data,
  };

  return (
    <AnswerCard title="Your setup" aria-label="Your setup" className="col-span-full">
      <ul className="flex gap-2">
        {setupTiles(input).map((t) => (
          <li
            key={t.label}
            className="flex min-w-0 flex-auto flex-col gap-0.5 rounded-[9px] border border-border bg-bg px-3 py-2"
          >
            <span className="text-[11px] tracking-[0.1em] text-muted uppercase">{t.label}</span>
            <b
              title={t.value}
              className={cn(
                'truncate text-[14.5px] font-semibold',
                t.dim ? 'text-muted' : 'text-text',
              )}
            >
              {t.value}
            </b>
            <span className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted">
              <span className={cn('size-[7px] shrink-0 rounded-full', DOT[t.tone])} />
              {t.note}
            </span>
          </li>
        ))}
      </ul>
      <Insight className="mt-3">{setupInsight(input, lastLineAt, now)}</Insight>
    </AnswerCard>
  );
}
