// The answer: the names as stash tabs in the game (copied ones dimmed, the next one lit), "Copy
// next" with the name it copies, and one line about the names.
import { Copy } from 'lucide-react';
import { AnswerCard, Button, cn, Insight } from '@/shared/ui';

export function StashStrip({
  names,
  next,
  insight,
  error,
  onCopyNext,
}: {
  names: readonly string[];
  /** Index of the tab "Copy next" copies; `names.length` when all are done. */
  next: number;
  insight: string | null;
  error: string | null;
  onCopyNext(): void;
}) {
  const nextName = names[next];
  const done = next >= names.length;
  return (
    <AnswerCard
      title="In the game"
      actions={
        <span className="text-xs text-muted">
          {Math.min(next, names.length)} of {names.length} copied
        </span>
      }
    >
      <section
        aria-label="Stash tabs"
        title="Drawn with this PC's fonts. The game's font may lack some of these characters."
        className="mt-3 flex min-w-0 items-end gap-1 overflow-hidden border-b border-accent/30 px-2"
      >
        {names.map((name, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: tabs are positional and names repeat
            key={i}
            title={name || undefined}
            className={cn(
              'min-w-0 truncate rounded-t-md border border-b-0 px-2.5 py-1.5 text-[13px] whitespace-nowrap',
              i === next
                ? 'border-accent bg-panel-2 text-accent'
                : i < next
                  ? 'border-border/60 text-muted'
                  : 'border-border text-soft',
            )}
          >
            {name || '(empty)'}
          </span>
        ))}
      </section>
      <div className="mt-3 flex items-center gap-4">
        <Button variant="primary" disabled={done || !nextName} onClick={onCopyNext}>
          <Copy size={14} />
          {done ? `All ${names.length} copied` : `Copy next · ${nextName || '(empty)'}`}
        </Button>
        {error ? (
          <p className="ml-auto text-sm text-danger">Copy failed: {error}</p>
        ) : (
          insight && <Insight className="ml-auto text-right">{insight}</Insight>
        )}
      </div>
    </AnswerCard>
  );
}
