// Recent items: what was pasted lately, each with the colours last wanted for it and what the
// cheapest way costs. A click brings one back.
import { compareMethods } from '@uberexile/domain/sockets';
import { useMemo } from 'react';
import { ListItem, ListRail } from '@/shared/ui';
import { formatCost } from '../answer';
import { recentSummary } from '../recent';
import type { RecentItem } from '../settings';

export function RecentItems({
  items,
  pickedId,
  onPick,
}: {
  items: readonly RecentItem[];
  pickedId: string | null;
  onPick: (item: RecentItem) => void;
}) {
  // The cheapest way per item, worked out again only when the list changes.
  const best = useMemo(
    () => new Map(items.map((r) => [r.id, compareMethods(r.input)[0]])),
    [items],
  );
  return (
    <ListRail aria-label="Recent items" title="Recent items" className="min-h-0 flex-1">
      {items.length === 0 && (
        <p className="px-1 py-2 text-xs text-muted">Paste an item to keep it here.</p>
      )}
      {items.map((r) => {
        const cheapest = best.get(r.id);
        return (
          <ListItem
            key={r.id}
            picked={r.id === pickedId}
            onPick={() => onPick(r)}
            label={r.name}
            title={r.name}
            detail={recentSummary(r)}
            trailing={
              cheapest && (
                <span className="text-accent" title="Chromatics expected, the cheapest way">
                  {formatCost(cheapest.expectedCost)}
                </span>
              )
            }
          />
        );
      })}
    </ListRail>
  );
}
