// Main-window notice card: tells the player, once, what an update changed in their stored data
// and what to do about it. One notice at a time, oldest first; "Got it" or the action dismisses it.
import { Info, X } from 'lucide-react';
import { useNav } from '@/core/nav';
import { dismissNotice, NOTICES, useNotices } from '@/core/notices';
import { Button } from '@/shared/ui';

export function NoticeCard() {
  const pending = useNotices((s) => s.pending);
  const go = useNav((s) => s.go);
  const id = pending[0];
  const notice = id ? NOTICES[id] : undefined;
  if (!id || !notice) return null;
  const { action } = notice;
  return (
    <aside
      aria-live="polite"
      aria-label="Notice"
      className="rounded-lg border border-accent bg-panel p-4 shadow-lg motion-safe:animate-slide-in motion-reduce:border-2 motion-reduce:bg-panel-2"
    >
      <header className="flex items-start gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent/15">
          <Info size={16} className="text-accent" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{notice.title}</p>
          <p className="text-xs text-muted">
            Changed in this update
            {pending.length > 1 && ` · 1 of ${pending.length}`}
          </p>
        </div>
        <button
          type="button"
          className="rounded p-0.5 text-muted hover:text-text"
          aria-label="Got it"
          title="Got it"
          onClick={() => void dismissNotice(id)}
        >
          <X size={14} />
        </button>
      </header>
      <p className="mt-2 text-xs">{notice.body}</p>
      <div className="mt-3 flex gap-2">
        {action && (
          <Button
            variant="primary"
            onClick={() => {
              go(action.page, action.section);
              void dismissNotice(id);
            }}
          >
            {action.label}
          </Button>
        )}
        <Button onClick={() => void dismissNotice(id)}>Got it</Button>
      </div>
    </aside>
  );
}
