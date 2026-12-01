// Dev-only page: proves the pipelines end to end. Use with `pnpm sim:log <scenario>`.
import { useState } from 'react';
import { useGameWindow } from '@/core/game';
import { readClipboard } from '@/core/input';
import { commands, errorMessage } from '@/core/ipc';
import { useLogFeed } from '@/core/log';
import { useSettings } from '@/core/settings';
import { Badge, Button, Card } from '@/shared/ui';
import { LogTailBadge } from '../layout/LogTailBadge';
import { DevChatCard } from './DevChatCard';
import { DevCopyCard } from './DevCopyCard';
import { DevUpdateCard } from './DevUpdateCard';

export function DevPanel() {
  const entries = useLogFeed((s) => s.entries);
  const clear = useLogFeed((s) => s.clear);
  const update = useSettings((s) => s.update);
  const parseErrors = useLogFeed((s) => s.errors);
  const gameWindow = useGameWindow((s) => s);
  const [clip, setClip] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<unknown>) => () =>
    void fn().catch((e: unknown) => setError(errorMessage(e)));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Dev</h1>
      {error && <p className="text-sm text-danger">{error}</p>}

      <Card
        title="Log tail"
        actions={
          <Button onClick={() => void update({ clientLogPath: __DEV_LOG_PATH__ })}>
            Use .dev/Client.txt
          </Button>
        }
      >
        <LogTailBadge showPath />
        <div className="mt-2">
          <Badge tone={parseErrors ? 'danger' : 'neutral'}>{parseErrors} parse errors</Badge>
        </div>
        <p className="mt-2 text-xs text-muted">
          Then run <code>pnpm sim:log trade</code> or <code>pnpm sim:log zones</code>.
        </p>
      </Card>

      <Card title="Game window">
        <pre className="text-xs text-muted">{JSON.stringify(gameWindow, null, 2)}</pre>
        <p className="mt-2 text-xs text-muted">
          Without the game: start the app with <code>UBEREXILE_FAKE_GAME_EXE=notepad.exe</code>.
        </p>
      </Card>

      <DevChatCard />
      <DevCopyCard />
      <DevUpdateCard />

      <Card title="Overlay & clipboard">
        <div className="flex flex-wrap gap-2">
          <Button onClick={run(() => commands.overlayToggle())}>Toggle overlay</Button>
          <Button onClick={run(async () => setClip(await readClipboard()))}>Read clipboard</Button>
        </div>
        {clip !== null && (
          <pre className="mt-3 max-h-48 overflow-auto rounded bg-bg p-2 text-xs whitespace-pre-wrap">
            {clip || '(empty)'}
          </pre>
        )}
      </Card>

      <Card title={`Log feed (${entries.length})`} actions={<Button onClick={clear}>Clear</Button>}>
        <ul className="flex max-h-96 flex-col gap-1 overflow-y-auto font-mono text-xs">
          {[...entries].reverse().map((e) => (
            <li key={e.id} className="border-b border-border/50 pb-1">
              <p className="truncate text-muted" title={e.raw}>
                {e.raw}
              </p>
              {e.parsed && (
                <p className="text-accent">
                  {e.parsed.event.type} {JSON.stringify(e.parsed.event)}
                </p>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
