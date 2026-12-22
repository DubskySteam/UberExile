import { GAME_LABEL } from '@uberexile/domain/game';
import { useGameWindow } from '@/core/game';
import { useLogTail } from '@/core/log';
import { useSettings } from '@/core/settings';
import { cn } from '@/shared/ui';
import { WindowControls } from './WindowControls';

/** The app icon (gold hexagon with a U), drawn so it follows the theme's accent. */
function Mark() {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true" className="text-accent">
      <path
        d="M12 1.8 21 7v10l-9 5.2L3 17V7z"
        fill="var(--color-bg)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.6 7.2v5.6a3.4 3.4 0 0 0 6.8 0V7.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

type Tone = 'success' | 'accent' | 'muted' | 'danger';
const TONE_BG: Record<Tone, string> = {
  success: 'bg-success',
  accent: 'bg-accent',
  muted: 'bg-muted',
  danger: 'bg-danger',
};

const GAME_STATE = {
  focused: ['success', 'in focus'],
  background: ['accent', 'in background'],
  notRunning: ['muted', 'not running'],
} as const;
const LOG_STATE = {
  watching: ['success', 'log watched'],
  missing: ['danger', 'log missing'],
  error: ['danger', 'log error'],
  stopped: ['muted', 'log stopped'],
} as const;

/** A status entry: a diamond in the state's colour, then the text. */
function Status({ tone, children }: { tone: Tone; children: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted">
      <span className={cn('size-[7px] rotate-45', TONE_BG[tone])} />
      {children}
    </span>
  );
}

/** Ornament either side of the title: a hairline fading out, then a diamond. */
function Flourish({ side }: { side: 'left' | 'right' }) {
  const line = (
    <span
      className={cn(
        // Shorter in a narrow window, so the title never runs into the status on the left.
        'h-px w-8 from-accent/70 to-transparent min-[1200px]:w-16',
        side === 'left' ? 'bg-gradient-to-l' : 'bg-gradient-to-r',
      )}
    />
  );
  const diamond = <span className="size-1.5 rotate-45 bg-accent/80" />;
  return side === 'left' ? (
    <>
      {line}
      {diamond}
    </>
  ) : (
    <>
      {diamond}
      {line}
    </>
  );
}

/**
 * The main window's title bar (the native frame is off). Clicks on the bar's own background
 * drag the window and a double-click maximises it; everything but the buttons is
 * pointer-events-none so those clicks reach the bar.
 */
export function TitleBar() {
  const game = useSettings((s) => s.settings.game);
  const [gameTone, gameLabel] = GAME_STATE[useGameWindow((s) => s.state)];
  const [logTone, logLabel] = LOG_STATE[useLogTail((s) => s.state)];
  return (
    <header
      data-tauri-drag-region
      className="relative flex h-9 shrink-0 select-none items-center bg-gradient-to-b from-panel-2 to-panel"
    >
      <div className="pointer-events-none relative flex items-center gap-3.5 pl-3">
        <Mark />
        <Status tone={gameTone}>{`${GAME_LABEL[game]} · ${gameLabel}`}</Status>
        <span className="h-3.5 w-px bg-border" />
        <Status tone={logTone}>{logLabel}</Status>
      </div>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3">
        <Flourish side="left" />
        <span className="text-[11px] font-semibold tracking-[0.4em] text-accent">UBEREXILE</span>
        <Flourish side="right" />
      </div>
      <div className="flex-1" />
      <div className="pointer-events-none relative">
        <WindowControls />
      </div>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-border via-accent/60 to-border" />
    </header>
  );
}
