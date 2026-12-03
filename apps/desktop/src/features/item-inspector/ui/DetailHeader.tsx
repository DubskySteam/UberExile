// Inspector page: the selected item's header. Class and rarity, the name, the facts a buyer
// filters by (base, item level, requirement, sockets), and the actions: re-check, links, pin.
import type { ParsedItem } from '@uberexile/domain/item';
import { tradeSearchUrl } from '@uberexile/domain/market';
import { RefreshCw } from 'lucide-react';
import { Button, cn } from '@/shared/ui';
import { type InspectedItem, MAX_PINS, pinCount, useInspected } from '../recent-items';
import { canRecheck } from '../state';
import { recheckInspected } from '../store';
import { LinkButton } from './LinkButton';
import { PinButton } from './Rail';
import { RARITY_TEXT } from './widgets/ItemCard';

/** "6 sockets · 5 linked"; null without sockets. */
function socketFact(item: ParsedItem): string | null {
  const groups = item.sockets ?? [];
  const total = groups.reduce((n, g) => n + g.length, 0);
  if (total === 0) return null;
  const linked = Math.max(...groups.map((g) => g.length));
  return linked > 1 ? `${total} sockets · ${linked} linked` : `${total} sockets`;
}

function facts(item: ParsedItem): string {
  return [
    item.name ? item.baseType : null,
    item.gemLevel !== null && `Level ${item.gemLevel}`,
    item.quality !== null && item.quality > 0 && `Quality +${item.quality}%`,
    item.itemLevel !== null && `Item level ${item.itemLevel}`,
    item.requirements.level !== undefined && `Requires level ${item.requirements.level}`,
    socketFact(item),
  ]
    .filter(Boolean)
    .join(' · ');
}

function Actions({ entry }: { entry: InspectedItem }) {
  const full = useInspected((s) => pinCount(s.items) >= MAX_PINS);
  const ninjaUrl = entry.status === 'priced' ? entry.quote?.ninjaUrl : undefined;
  const tradeUrl = entry.trade?.tradeUrl ?? tradeSearchUrl(entry.game, entry.league, entry.item);
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
      {canRecheck(entry) && (
        // One poe.ninja lookup per click in the current league; no game input.
        <Button
          className="px-2 py-1 text-xs"
          title="Look the price up again (current league)"
          onClick={() => void recheckInspected(entry.id)}
        >
          <RefreshCw className="size-3.5" /> Re-check
        </Button>
      )}
      {ninjaUrl && (
        <LinkButton compact url={ninjaUrl} label="poe.ninja" title="Open on poe.ninja" />
      )}
      {tradeUrl && (
        <LinkButton compact url={tradeUrl} label="Open on trade" title="This search on trade" />
      )}
      <PinButton entry={entry} full={full} className="border border-border" />
    </div>
  );
}

export function DetailHeader({ entry }: { entry: InspectedItem }) {
  const { item } = entry;
  const color = item.rarity ? RARITY_TEXT[item.rarity] : 'text-rarity-normal';
  const caption = [item.itemClass ?? entry.title, item.rarity].filter(Boolean).join(' · ');
  const line = facts(item);
  return (
    <header className="flex shrink-0 items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="flex gap-2 text-[11px] tracking-[0.08em] text-muted uppercase">
          <span>{caption}</span>
          {item.flags.corrupted && <span className="text-corrupted">Corrupted</span>}
          {item.flags.mirrored && <span>Mirrored</span>}
          {item.flags.unidentified && <span>Unidentified</span>}
        </p>
        <h2 className={cn('truncate text-xl font-semibold', color)}>
          {item.name ?? item.baseType}
        </h2>
        {line && <p className="truncate text-sm text-muted">{line}</p>}
      </div>
      <Actions entry={entry} />
    </header>
  );
}
