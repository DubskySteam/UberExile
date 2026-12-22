// Page header chip: how many of the listed items were checked today (inspected or priced).
import { useNow } from '@/shared/lib/use-now';
import { PageChip } from '@/shared/ui';
import { checkedToday, useInspected } from '../recent-items';

export function CheckedToday() {
  const now = useNow(60_000);
  const n = useInspected((s) => checkedToday(s.items, now));
  if (n === 0) return null;
  return (
    <PageChip>
      <b className="font-mono">{n}</b> {n === 1 ? 'item' : 'items'} checked today
    </PageChip>
  );
}
