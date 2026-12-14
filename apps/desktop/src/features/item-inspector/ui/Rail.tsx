// Inspector rail: pinned items first, then the recent checks (newest
// first); scrolls inside the page. Each row has a pin toggle.
import { Pin, PinOff } from 'lucide-react';
import { formatAge } from '@/shared/lib/time';
import { cn } from '@/shared/ui';
import {
  type InspectedItem,
  MAX_PINS,
  pinCount,
  railGroups,
  togglePin,
  useInspected,
} from '../recent-items';
import { railPrice } from './rail-price';
import { RARITY_TEXT } from './widgets/ItemCard';

export function ListPrice({ entry }: { entry: InspectedItem }) {
  const { text, priced } = railPrice(entry);
  return <span className={priced ? 'text-chaos' : 'font-sans text-muted text-xs'}>{text}</span>;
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
        title={checkedLabel(entry, now)}
        className={cn(
          'flex w-full flex-col gap-0.5 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors',
          selected ? 'border-accent/60 bg-panel-2' : 'border-transparent hover:bg-panel-2/60',
        )}
      >
        <span className="flex w-full items-baseline gap-2">
          <span className={cn('min-w-0 flex-1 truncate font-semibold', rarityText(entry))}>
            {entry.title}
          </span>
          <span className="shrink-0 font-mono">
            <ListPrice entry={entry} />
          </span>
        </span>
        <span className="truncate pr-6 text-muted text-xs">{baseLine(entry)}</span>
      </button>
      <PinButton
        entry={entry}
        full={full}
        // Pins always show their toggle; other rows on hover / keyboard focus.
        className={cn(
          'absolute right-1 bottom-1',
          !entry.pinned && 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100',
        )}
      />
    </li>
  );
}

function GroupLabel({ children }: { children: string }) {
  return (
    <li className="px-2.5 pt-2.5 pb-1 font-semibold text-[11px] text-muted uppercase tracking-widest">
      {children}
    </li>
  );
}

const rarityText = (entry: InspectedItem) =>
  entry.item.rarity ? RARITY_TEXT[entry.item.rarity] : 'text-rarity-normal';

/** The base under a named item, else its class. */
const baseLine = (entry: InspectedItem): string =>
  entry.subtitle ?? (entry.item.name ? entry.item.baseType : (entry.item.itemClass ?? ''));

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
    <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto pr-1" aria-label="Checked items">
      {pinned.length > 0 && <GroupLabel>{`Pinned (${pinned.length})`}</GroupLabel>}
      {pinned.map(row)}
      {pinned.length > 0 && recent.length > 0 && <GroupLabel>Recent</GroupLabel>}
      {recent.map(row)}
    </ul>
  );
}
