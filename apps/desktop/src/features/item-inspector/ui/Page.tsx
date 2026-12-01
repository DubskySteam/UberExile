// Market dashboard: last inspected items in a rail + the selected one in
// detail (item card, price, chart). Fits the page: rail and detail scroll inside.
import { EmptyState } from '@/shared/ui';
import { useInspected } from '../recent-items';
import { Detail } from './Detail';
import { Rail } from './Rail';

export function ItemInspectorPage() {
  const items = useInspected((s) => s.items);
  const selectedId = useInspected((s) => s.selectedId);
  const notice = useInspected((s) => s.notice);
  if (items.length === 0) {
    return (
      <EmptyState title={notice ?? 'No items checked yet'}>
        Hover an item in game and press Ctrl+D to show it, or Ctrl+Shift+D to also check its price.
        Checked items show up here.
      </EmptyState>
    );
  }
  const selected = items.find((i) => i.id === selectedId) ?? items[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {notice && <p className="shrink-0 text-sm text-muted">Last check: {notice}</p>}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(14rem,18%)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] gap-4">
        <Rail items={items} selectedId={selected?.id ?? null} />
        {selected && <Detail entry={selected} />}
      </div>
    </div>
  );
}
