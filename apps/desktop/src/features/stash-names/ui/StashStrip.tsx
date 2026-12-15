import { cn } from '@/shared/ui';

/** The names as a row of stash tabs; copied ones are filled, the last copy is outlined. */
export function StashStrip({
  names,
  next,
  copied,
}: {
  names: readonly string[];
  next: number;
  copied: number | null;
}) {
  return (
    <section
      aria-label="Stash preview"
      title="Drawn with this PC's fonts. The game's font may lack some of these characters."
      className="flex shrink-0 items-end gap-1 overflow-hidden rounded-lg border border-border bg-bg px-2.5 pt-2.5"
    >
      {names.map((name, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: tabs are positional and names repeat
          key={i}
          className={cn(
            'shrink-0 rounded-t-md border border-b-0 px-2.5 py-1.5 text-sm whitespace-nowrap',
            i === copied ? 'border-accent' : 'border-border',
            i < next ? 'bg-panel-2' : 'bg-transparent',
            !name && 'text-muted',
          )}
        >
          {name || '(empty)'}
        </span>
      ))}
    </section>
  );
}
