// The quick start's choice steps: game, Client.txt, theme, font, hotkeys. Each applies its choice
// as it is made, so Back, Skip or closing the app never loses or half-applies anything. What each
// step is about stands on the left (the stage); these are the right-hand sides.
import { GAME_IDS, GAME_LABEL } from '@uberexile/domain';
import { useState } from 'react';
import { useHotkeyCatalog } from '@/core/hotkeys';
import { useLogPath } from '@/core/log';
import { useSettings } from '@/core/settings';
import { Button, cn } from '@/shared/ui';
import { ThemePicker } from '../layout/ThemePicker';
import { FontPicker } from '../settings/FontPicker';
import { inputClass } from '../settings/input';
import { hotkeySummary } from './hotkey-summary';
import { ChoiceTile, Diamond, roman } from './parts';

const GAME_LINE = {
  poe1: 'The original. Leagues, maps, the Atlas.',
  poe2: 'The sequel. Waystones, tablets, the new Atlas.',
} as const;

export function GameStep() {
  const game = useSettings((s) => s.settings.game);
  const update = useSettings((s) => s.update);
  return (
    <div role="radiogroup" aria-label="Game" className="flex flex-col gap-4">
      {GAME_IDS.map((g, i) => (
        <ChoiceTile
          key={g}
          className="h-42 px-7"
          checked={game === g}
          onSelect={() => void update({ game: g })}
          title={GAME_LABEL[g]}
          line={GAME_LINE[g]}
          decor={
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-1.5 right-6 font-serif text-[120px] leading-none',
                  game === g ? 'text-accent/20' : 'text-panel-2',
                )}
              >
                {roman(i + 1)}
              </span>
              {game === g && (
                <span className="absolute top-5 left-7 flex items-center gap-2 text-xs text-accent-strong">
                  <Diamond />
                  Selected
                </span>
              )}
            </>
          }
        />
      ))}
    </div>
  );
}

export function LogStep() {
  const saved = useSettings((s) => s.settings.clientLogPath);
  const update = useSettings((s) => s.update);
  const detected = useLogPath((s) => s.detected);
  const [path, setPath] = useState(saved ?? '');
  const inUse = saved ?? detected;
  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-border bg-panel p-5">
        {inUse ? (
          <>
            <p className="flex items-center gap-2.5 text-sm">
              <Diamond className="size-2.5 bg-success" />
              {saved ? 'Using the path you entered' : 'Found it by itself'}
            </p>
            <p className="mt-2 font-mono text-xs break-all text-muted">{inUse}</p>
          </>
        ) : (
          <p className="flex items-start gap-2.5 text-sm">
            <Diamond className="mt-1.5 size-2.5 border border-accent" />
            <span>
              <span className="font-semibold">Not found yet.</span> Start the game once and it is
              found by itself, or enter the path below.
            </span>
          </p>
        )}
      </div>
      <div className="flex gap-2">
        <input
          className={inputClass}
          value={path}
          aria-label="Path to Client.txt"
          placeholder={detected ?? 'C:\\…\\Path of Exile\\logs\\Client.txt'}
          onChange={(e) => setPath(e.target.value)}
        />
        <Button
          className="shrink-0 whitespace-nowrap"
          onClick={() => void update({ clientLogPath: path.trim() || null })}
        >
          {path.trim() ? 'Use this path' : 'Find it by itself'}
        </Button>
      </div>
      <p className="text-xs text-muted">Fine to leave for later: Settings → Game &amp; log.</p>
    </div>
  );
}

export function ThemeStep() {
  const theme = useSettings((s) => s.settings.theme);
  const update = useSettings((s) => s.update);
  return <ThemePicker value={theme} onChange={(t) => void update({ theme: t })} />;
}

export function FontStep() {
  const font = useSettings((s) => s.settings.font);
  const update = useSettings((s) => s.update);
  return <FontPicker live value={font} onChange={(f) => void update({ font: f })} />;
}

/** The Hotkeys tool's id (frozen): its actions are the player's chat commands. */
const COMMANDS_GROUP = 'hotkeys';

export function HotkeysStep() {
  const actions = useHotkeyCatalog((s) => s.actions);
  const groups = useHotkeyCatalog((s) => s.groups);
  const user = useSettings((s) => s.settings.hotkeys);
  const summary = hotkeySummary(actions, { ...groups, [COMMANDS_GROUP]: 'Chat commands' }, user);
  return (
    <div className="flex flex-col gap-5">
      {summary.map((g) => (
        <section key={g.title} className="flex flex-col gap-2">
          <h2 className="text-[11px] font-semibold tracking-[0.24em] text-accent uppercase">
            {g.title}
          </h2>
          <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-panel">
            {g.keys.map((k) => (
              <li key={k.title} className="flex items-center justify-between gap-4 px-5 py-2.5">
                <span className="min-w-0 truncate text-sm font-medium">{k.title}</span>
                <Keycaps keys={k.key} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** `Alt+Shift+F` as three keycaps (an accelerator never repeats a key). */
function Keycaps({ keys }: { keys: string }) {
  return (
    <span role="img" aria-label={keys} className="flex shrink-0 items-center gap-1.5">
      {keys.split('+').map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-xs text-muted/70">+</span>}
          <kbd className="inline-flex h-7 min-w-8 items-center justify-center rounded-md border border-b-[3px] border-border bg-panel-2 px-2 font-mono text-xs font-semibold">
            {p}
          </kbd>
        </span>
      ))}
    </span>
  );
}
