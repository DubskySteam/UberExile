import type { GameId } from '@uberexile/domain';
import { LoaderCircle, Play, Power } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGameWindow } from '@/core/game';
import {
  gameButtonMode,
  KILL_CONFIRM_MS,
  killGame,
  LAUNCH_PENDING_MS,
  launchGame,
} from '@/core/game/main';
import { errorMessage } from '@/core/ipc';
import { useSettings } from '@/core/settings';
import { cn } from '@/shared/ui';

const SHORT: Record<GameId, string> = { poe1: 'PoE', poe2: 'PoE 2' };

/** Sidebar Start / Kill button. One launch or one kill per click; kill needs 2 clicks. */
export function GameProcessButton() {
  const selected = useSettings((s) => s.settings.game);
  const running = useGameWindow((s) => s.state !== 'notRunning');
  const runningGame = useGameWindow((s) => s.game);
  const [starting, setStarting] = useState(false);
  const [killing, setKilling] = useState(false);
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (running) setStarting(false);
    else setArmed(false);
  }, [running]);
  useEffect(() => {
    if (!starting) return;
    const t = setTimeout(() => setStarting(false), LAUNCH_PENDING_MS);
    return () => clearTimeout(t);
  }, [starting]);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), KILL_CONFIRM_MS);
    return () => clearTimeout(t);
  }, [armed]);

  const mode = gameButtonMode({ running, starting, killing, armed });
  const name = SHORT[running ? (runningGame ?? selected) : selected];

  const onClick = async () => {
    setError(null);
    if (mode === 'start') {
      setStarting(true);
      try {
        await launchGame(selected);
      } catch (e) {
        setStarting(false);
        setError(errorMessage(e));
        console.error('game launch failed', e);
      }
    } else if (mode === 'kill') {
      setArmed(true);
    } else if (mode === 'confirm-kill') {
      setArmed(false);
      setKilling(true);
      try {
        await killGame();
      } catch (e) {
        setError(errorMessage(e));
        console.error('game kill failed', e);
      } finally {
        setKilling(false);
      }
    }
  };

  const view = {
    start: { icon: <Play size={16} />, label: `Start ${name}`, tone: 'text-success' },
    starting: { icon: <Spinner />, label: `Starting ${name}…`, tone: 'text-muted' },
    kill: { icon: <Power size={16} />, label: `Kill ${name}`, tone: 'text-danger' },
    'confirm-kill': { icon: <Power size={16} />, label: 'Click again to kill', tone: 'confirm' },
    killing: { icon: <Spinner />, label: `Closing ${name}…`, tone: 'text-muted' },
  }[mode];
  const disabled = mode === 'starting' || mode === 'killing';

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => void onClick()}
        title={mode === 'kill' ? 'Terminates the game process (unsaved state is lost)' : undefined}
        className={cn(
          'flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition duration-150 active:scale-[0.98] disabled:cursor-default disabled:active:scale-100',
          view.tone === 'confirm'
            ? 'border-danger bg-danger text-bg'
            : cn('border-border bg-bg hover:bg-panel-2', view.tone),
        )}
      >
        {view.icon}
        <span className="flex-1">{view.label}</span>
      </button>
      {error && (
        <p className="px-1 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Spinner() {
  return <LoaderCircle size={16} className="motion-safe:animate-spin" />;
}
