// Inspector detail, the answer card: what kind of price it is, the item's name in its rarity
// colour and the facts a buyer filters by (base, item level, requirement, sockets), the price on
// the right, then the listings or notes, one insight and the actions (re-check, poe.ninja, pin,
// open on the trade site).
import type { ParsedItem } from '@uberexile/domain/item';
import { tradeSearchUrl } from '@uberexile/domain/market';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { AnswerCard, Button, CardTitle, cn, Insight } from '@/shared/ui';
import { type InspectedItem, MAX_PINS, pinCount, togglePin, useInspected } from '../recent-items';
import { canRecheck } from '../state';
import { recheckInspected } from '../store';
import { LinkButton } from './LinkButton';
import { RARITY_TEXT } from './widgets/ItemCard';

const ACTION = 'h-[34px] rounded-[7px] px-3.5 text-[13px] font-semibold';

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

function Actions({ entry, primary }: { entry: InspectedItem; primary?: ReactNode }) {
  const full = useInspected((s) => pinCount(s.items) >= MAX_PINS);
  const pinned = !!entry.pinned;
  const ninjaUrl = entry.status === 'priced' ? entry.quote?.ninjaUrl : undefined;
  // Rares open their last search; everything else the plain search for the item.
  const tradeUrl = entry.trade
    ? entry.trade.tradeUrl
    : tradeSearchUrl(entry.game, entry.league, entry.item);
  return (
    <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
      {canRecheck(entry) && (
        // One poe.ninja lookup per click in the current league; no game input.
        <Button
          className={ACTION}
          title="Look the price up again (current league)"
          onClick={() => void recheckInspected(entry.id)}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" /> Re-check
        </Button>
      )}
      {ninjaUrl && (
        <LinkButton url={ninjaUrl} label="poe.ninja" title="Open on poe.ninja" className={ACTION} />
      )}
      <Button
        className={ACTION}
        aria-pressed={pinned}
        disabled={full && !pinned}
        title={
          full && !pinned
            ? `${MAX_PINS} pins at most: unpin one first`
            : pinned
              ? 'Unpin'
              : 'Pin (kept after restart)'
        }
        onClick={() => togglePin(entry.id)}
      >
        {pinned ? 'Unpin' : 'Pin'}
      </Button>
      {tradeUrl && (
        <LinkButton
          variant={primary ? undefined : 'primary'}
          url={tradeUrl}
          label="Open on trade site"
          title={entry.trade ? 'The last search on the trade site' : 'This item on the trade site'}
          className={ACTION}
        />
      )}
      {primary}
    </div>
  );
}

export function ItemAnswer({
  entry,
  kind,
  price,
  insight,
  primary,
  children,
}: {
  entry: InspectedItem;
  /** "Cheapest match", "Price", "Not priced yet". */
  kind: string;
  price?: ReactNode;
  insight?: string | null;
  /** The main action after the others, e.g. Check price; "Open on trade site" is then plain. */
  primary?: ReactNode;
  /** Between the price and the actions: the listing dots, notes. */
  children?: ReactNode;
}) {
  const { item } = entry;
  const color = item.rarity ? RARITY_TEXT[item.rarity] : 'text-rarity-normal';
  const caption = [item.itemClass ?? entry.title, item.rarity].filter(Boolean).join(' · ');
  const flags = [
    item.flags.corrupted && 'Corrupted',
    item.flags.mirrored && 'Mirrored',
    item.flags.unidentified && 'Unidentified',
  ].filter(Boolean);
  const line = facts(item);
  return (
    <AnswerCard aria-label="Price" className="flex shrink-0 flex-col gap-3.5">
      <div className="flex items-end gap-5">
        <div className="min-w-0 flex-1">
          <CardTitle as="div">{kind}</CardTitle>
          <h2
            className={cn(
              'mt-1 truncate font-title text-[28px] leading-[1.15] font-semibold',
              color,
            )}
            title={caption}
          >
            {item.name ?? item.baseType}
          </h2>
          <p className="truncate text-[13px] text-muted">
            {line}
            {flags.map((f) => (
              <span key={String(f)} className={cn('ml-2', f === 'Corrupted' && 'text-corrupted')}>
                {f}
              </span>
            ))}
          </p>
        </div>
        {price}
      </div>
      {children}
      {/* The insight takes a row of its own when the actions leave it too little room. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        {insight && (
          <div className="min-w-72 flex-1">
            <Insight>{insight}</Insight>
          </div>
        )}
        <Actions entry={entry} primary={primary} />
      </div>
    </AnswerCard>
  );
}
