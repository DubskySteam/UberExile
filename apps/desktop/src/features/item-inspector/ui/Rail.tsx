// Inspector rail: pinned items first, then the recent checks (newest
// first); scrolls inside the page. Each row has a pin toggle.
import { Pin, PinOff } from 'lucide-react';
import { formatAge } from '@/shared/lib/time';
import { cn } from '@/shared/ui';
import { formatChaos } from '../format';
import {
  type InspectedItem,
  MAX_PINS,
  pinCount,
  railGroups,
  togglePin,
  useInspected,
} from '../recent-items';

export function ListPrice({ entry }: { entry: InspectedItem }) {
  if (entry.quote) return <span className="text-chaos">{formatChaos(entry.quote.chaos)} c</span>;
  const rareMin =
    entry.status === 'priced' ? entry.trade?.summary.minChaos : (entry.savedMinChaos ?? null);
  if (rareMin != null) return <span className="text-chaos">from {formatChaos(rareMin)} c</span>;
  if (entry.status === 'loading') return <span>…</span>;
  return <span>{entry.status === 'inspected' ? 'no price yet' : '–'}</span>;
}

/** "checked 3 h ago" for pins (their price may be days old), the check time otherwise. */
export function checkedLabel(entry: InspectedItem, now: number): string {
  if (!entry.pinned) return new Date(entry.at).toLocaleTimeString();
  const at = entry.pricedAt ?? entry.at;
  const age = formatAge(new Date(at).toISOString(), now);
  return age === '0 min' ? 'checked just now' : `checked ${age} ago`;
}

export function PinButton({
  entry,
  full,
  className,
}: {
  entry: InspectedItem;
  /** MAX_PINS reached: only unpinning works. */
  full: boolean;
  className?: string;
}) {
  const pinned = !!entry.pinned;
  const blocked = full && !pinned;
  const label = pinned ? 'Unpin' : 'Pin (kept after restart)';
  return (
    <button
      type="button"
      onClick={() => togglePin(entry.id)}
      disabled={blocked}
      aria-pressed={pinned}
      aria-label={pinned ? `Unpin ${entry.title}` : `Pin ${entry.title}`}
      title={blocked ? `${MAX_PINS} pins at most: unpin one first` : label}
      className={cn(
        'rounded p-1 text-muted hover:bg-panel-2 hover:text-accent disabled:opacity-40',
        pinned && 'text-accent',
        className,
      )}
    >
      {pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
    </button>
  );
}

function Row({
  entry,
  selected,
  full,
  now,
}: {
  entry: InspectedItem;
  selected: boolean;
  full: boolean;
  now: number;
}) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={() => useInspected.setState({ selectedId: entry.id })}
        aria-current={selected ? 'true' : undefined}
        className={cn(
          'flex w-full flex-col rounded-md border py-1.5 pr-8 pl-2.5 text-left text-sm',
          selected ? 'border-accent bg-panel-2' : 'border-border bg-panel hover:border-accent/50',
        )}
      >
        <span className="truncate font-medium">{entry.title}</span>
        <span className="flex justify-between gap-2 text-xs text-muted">
          <ListPrice entry={entry} />
          <span className="truncate">{checkedLabel(entry, now)}</span>
        </span>
      </button>
      <PinButton
        entry={entry}
        full={full}
        // Pins always show their toggle; other rows on hover / keyboard focus.
        className={cn(
          'absolute top-1 right-1',
          !entry.pinned && 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
        )}
      />
    </li>
  );
}

function GroupLabel({ children }: { children: string }) {
  return <li className="px-1 pt-1 text-[11px] text-muted uppercase tracking-wide">{children}</li>;
}

export function Rail({
  items,
  selectedId,
}: {
  items: readonly InspectedItem[];
  selectedId: string | null;
}) {
  const { pinned, recent } = railGroups(items);
  const full = pinCount(items) >= MAX_PINS;
  const now = Date.now();
  const row = (i: InspectedItem) => (
    <Row key={i.id} entry={i} selected={i.id === selectedId} full={full} now={now} />
  );
  return (
    <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto pr-1" aria-label="Checked items">
      {pinned.length > 0 && <GroupLabel>{`Pinned (${pinned.length})`}</GroupLabel>}
      {pinned.map(row)}
      {pinned.length > 0 && recent.length > 0 && <GroupLabel>Recent</GroupLabel>}
      {recent.map(row)}
    </ul>
  );
}
