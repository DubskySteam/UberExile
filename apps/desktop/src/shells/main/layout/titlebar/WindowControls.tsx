import { getCurrentWindow, type Window } from '@tauri-apps/api/window';
import { Copy, Minus, Square, X } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { cn } from '@/shared/ui';

/** Runs a window call; outside Tauri (the browser preview) there is no window to talk to. */
function act(fn: (w: Window) => Promise<unknown>) {
  return () => {
    try {
      fn(getCurrentWindow()).catch((e: unknown) => console.error('window control failed', e));
    } catch {
      /* no Tauri window */
    }
  };
}

function useMaximized(): boolean {
  const [max, setMax] = useState(false);
  useEffect(() => {
    let off: (() => void) | undefined;
    let gone = false;
    try {
      const w = getCurrentWindow();
      const sync = () => void w.isMaximized().then(setMax, () => {});
      sync();
      w.onResized(sync).then(
        (u) => {
          if (gone) u();
          else off = u;
        },
        () => {},
      );
    } catch {
      /* no Tauri window */
    }
    return () => {
      gone = true;
      off?.();
    };
  }, []);
  return max;
}

/** A diamond-framed button; the icon inside is turned back upright. */
function Btn({
  label,
  onClick,
  close,
  children,
}: {
  label: string;
  onClick(): void;
  close?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'pointer-events-auto grid size-[22px] rotate-45 place-items-center border border-border bg-bg/60 text-muted transition-colors',
        close ? 'hover:border-danger hover:text-danger' : 'hover:border-accent hover:text-accent',
      )}
    >
      <span className="-rotate-45">{children}</span>
    </button>
  );
}

/** Minimise, maximise/restore and close (close hides to the tray, like the native button). */
export function WindowControls() {
  const max = useMaximized();
  return (
    <div className="flex items-center gap-3.5 pr-4">
      <Btn label="Minimize" onClick={act((w) => w.minimize())}>
        <Minus size={12} strokeWidth={1.75} />
      </Btn>
      <Btn label={max ? 'Restore' : 'Maximize'} onClick={act((w) => w.toggleMaximize())}>
        {max ? (
          <Copy size={10} strokeWidth={1.75} className="-scale-x-100" />
        ) : (
          <Square size={10} strokeWidth={1.75} />
        )}
      </Btn>
      <Btn label="Close" close onClick={act((w) => w.close())}>
        <X size={12} strokeWidth={1.75} />
      </Btn>
    </div>
  );
}
