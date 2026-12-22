// Inspector rail: pinned items first, then the recent checks (newest first), one compact row
// each (pin toggle, name in its rarity colour, price); Import pins / Export pins at the bottom.
import { Pin, PinOff } from 'lucide-react';
import { useState } from 'react';
import { readClipboard, writeClipboard } from '@/core/input';
import { formatAge } from '@/shared/lib/time';
import { Button, CardTitle, cn, ListItem, ListRail } from '@/shared/ui';
import { importPins, pinsFromText, pinsToText } from '../pin-list';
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

/** The rail's own toggle: a pin, filled gold when pinned. */
function RowPin({ entry, full }: { entry: InspectedItem; full: boolean }) {
  const pinned = !!entry.pinned;
  const blocked = full && !pinned;
  return (
    <button
      type="button"
      onClick={() => togglePin(entry.id)}
      disabled={blocked}
      aria-pressed={pinned}
      aria-label={pinned ? `Unpin ${entry.title}` : `Pin ${entry.title}`}
      title={blocked ? `${MAX_PINS} pins at most: unpin one first` : pinned ? 'Unpin' : 'Pin'}
      className={cn(
        '-m-1 rounded p-1 hover:bg-panel-2 disabled:opacity-40',
        pinned ? 'text-accent' : 'text-muted/70 hover:text-accent',
      )}
    >
      <Pin className="size-3.5" fill={pinned ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}

const rarityText = (entry: InspectedItem) =>
  entry.item.rarity ? RARITY_TEXT[entry.item.rarity] : 'text-rarity-normal';

/** The base under a named item, else its class. */
const baseLine = (entry: InspectedItem): string =>
  entry.subtitle ?? (entry.item.name ? entry.item.baseType : (entry.item.itemClass ?? ''));

function Group({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-1.5 pt-3 pb-1 first:pt-0">
      <CardTitle as="h3">{title}</CardTitle>
      <span className="text-xs text-muted">{note}</span>
    </div>
  );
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
  const row = (i: InspectedItem) => {
    const base = baseLine(i);
    return (
      <ListItem
        key={i.id}
        picked={i.id === selectedId}
        onPick={() => useInspected.setState({ selectedId: i.id })}
        title={`${i.title}${base ? ` · ${base}` : ''} · ${checkedLabel(i, now)}`}
        className="py-1 pl-2.5 text-[13px]"
        leading={<RowPin entry={i} full={full} />}
        label={<span className={rarityText(i)}>{i.title}</span>}
        trailing={
          <span className="text-[13px] font-semibold">
            <ListPrice entry={i} />
          </span>
        }
      />
    );
  };
  return (
    <ListRail aria-label="Checked items" footer={<PinFile items={items} />}>
      {pinned.length > 0 && (
        <Group title="Pinned" note={`${pinned.length} ${pinned.length === 1 ? 'item' : 'items'}`} />
      )}
      {pinned.map(row)}
      {recent.length > 0 && <Group title="Recent" note="newest first" />}
      {recent.map(row)}
    </ListRail>
  );
}

/** Export pins copies them as text; Import pins adds the pins from a copied pin list. */
function PinFile({ items }: { items: readonly InspectedItem[] }) {
  const [note, setNote] = useState<string | null>(null);
  const pins = pinCount(items);
  const copy = async () => {
    try {
      await writeClipboard(pinsToText(items));
      setNote(`${pins} ${pins === 1 ? 'pin' : 'pins'} copied`);
    } catch (e) {
      console.error('inspector pins: copy failed', e);
      setNote('Could not copy the pins');
    }
  };
  const paste = async () => {
    const list = pinsFromText((await readClipboard()) ?? '');
    if (!list) return setNote('Copy a pin list first');
    const { added, skipped } = importPins(list);
    setNote(skipped > 0 ? `${added} added, ${skipped} already here or no room` : `${added} added`);
  };
  return (
    <>
      <Button
        className="h-7 rounded-[7px] px-2.5 text-xs font-semibold"
        title="Adds the pins from a pin list you copied"
        onClick={() => void paste()}
      >
        Import pins
      </Button>
      <Button
        className="h-7 rounded-[7px] px-2.5 text-xs font-semibold"
        title="Copies your pins as text, to keep or share"
        disabled={pins === 0}
        onClick={() => void copy()}
      >
        Export pins
      </Button>
      {note && (
        <span role="status" className="min-w-0 truncate text-xs text-muted">
          {note}
        </span>
      )}
    </>
  );
}
