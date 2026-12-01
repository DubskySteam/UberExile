// Main-window update prompt: pops up once a check finds a new version, so users don't
// have to look in Settings. "Later" hides it for that version; installing still needs a click.
import { Download, X } from 'lucide-react';
import { BUILTIN_PAGES, SETTINGS_SECTIONS, useNav } from '@/core/nav';
import { Button, cn } from '@/shared/ui';
import { dismissUpdate, installUpdate, shouldPrompt, useUpdater } from './updater';

/** First paragraph of the release notes: the one-line summary. */
function summary(notes: string | null): string | null {
  const first = notes?.split(/\n\s*\n/)[0]?.trim();
  return first || null;
}

export function UpdatePrompt() {
  const state = useUpdater();
  const { page, settingsSection, go } = useNav();
  // Settings → Updates shows the same update, with the full notes (other categories don't).
  const onUpdates =
    page === BUILTIN_PAGES.settings && settingsSection === SETTINGS_SECTIONS.updates;
  if (!shouldPrompt(state) || onUpdates) return null;
  const { status, version, notes, progress, error } = state;
  const installing = status === 'installing';
  const text = summary(notes);

  // Slides in, then pulses an accent glow until "Later" or installing. With reduced
  // motion it stands out by a thick accent border and a lighter background instead.
  return (
    <aside
      aria-live="polite"
      className={cn(
        'fixed right-5 bottom-5 z-50 w-80 rounded-lg border border-accent bg-panel p-4 shadow-lg',
        'motion-reduce:border-2 motion-reduce:bg-panel-2',
        installing ? 'motion-safe:animate-slide-in' : 'motion-safe:animate-slide-in-attention',
      )}
    >
      <header className="flex items-start gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15">
          <Download size={16} className="text-accent motion-safe:animate-nudge" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">Update available</p>
          <p className="text-xs text-muted">UberExile {version} is ready to install.</p>
        </div>
        <button
          type="button"
          className="rounded p-0.5 text-muted hover:text-text"
          aria-label="Later"
          title="Later"
          disabled={installing}
          onClick={dismissUpdate}
        >
          <X size={14} />
        </button>
      </header>
      {text && <p className="mt-2 line-clamp-3 text-xs text-muted">{text}</p>}
      {error && <p className="mt-2 text-xs text-danger">Update failed: {error}</p>}
      {installing ? (
        <p className="mt-3 text-xs text-accent">
          Downloading{progress !== null ? ` ${Math.round(progress * 100)}%` : '…'} The installer
          opens and UberExile starts again when it is done.
        </p>
      ) : (
        <div className="mt-3 flex gap-2">
          <Button variant="primary" onClick={() => void installUpdate()}>
            Install and restart
          </Button>
          <Button onClick={() => go(BUILTIN_PAGES.settings, SETTINGS_SECTIONS.updates)}>
            What's new
          </Button>
        </div>
      )}
    </aside>
  );
}
