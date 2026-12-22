import type { MapMod, MapModSet } from '@uberexile/domain/regex';
import { X } from 'lucide-react';
import { Card, cn } from '@/shared/ui';
import type { MapsState } from '../settings';

/** Tooltip heading per set: the item, and the tier line where the game has several sets. */
const HEADING: Record<MapModSet, { name: string; tier?: string }> = {
  map: { name: 'Your map', tier: 'Tier 1-16' },
  uber: { name: 'Your map', tier: 'Tier 17' },
  waystone: { name: 'Your waystone' },
  tablet: { name: 'Your tablet' },
};

function lineText(line: string): string {
  return line.replace(/#/g, 'X');
}

/**
 * The rail's map card: an item-tooltip style preview of what the search looks for, wanted mods
 * green, avoided mods red and struck through. Clicking a mod removes it from the search.
 */
export function MapPreview({
  state,
  mods,
  onRemove,
  className,
}: {
  state: MapsState;
  mods: readonly MapMod[];
  onRemove: (id: string) => void;
  className?: string;
}) {
  const byId = new Map(mods.map((m) => [m.id, m]));
  const pick = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((m): m is MapMod => m !== undefined);
  const want = pick(state.want);
  const avoid = pick(state.avoid);
  const heading = HEADING[state.set];
  const empty = want.length === 0 && avoid.length === 0 && !state.minQuantity;

  const section = (list: MapMod[], tone: 'want' | 'avoid') =>
    list.map((m) => (
      <button
        key={m.id}
        type="button"
        title="Remove"
        aria-label={`Remove: ${m.lines.map(lineText).join(' / ')}`}
        onClick={() => onRemove(m.id)}
        className={cn(
          'group flex w-full items-center justify-center gap-1 rounded px-1 text-center hover:bg-panel-2 motion-safe:animate-fade-in',
          tone === 'want' ? 'text-success' : 'text-danger line-through decoration-danger/60',
        )}
      >
        <span>{m.lines.map(lineText).join(' / ')}</span>
        <X size={12} className="shrink-0 opacity-0 group-hover:opacity-70" />
      </button>
    ));

  return (
    <Card
      fill
      aria-label="Map preview"
      title="Map preview"
      actions={heading.tier && <span className="text-xs text-muted">{heading.tier}</span>}
      className={className}
    >
      <div className="flex flex-col gap-0.5 rounded-[7px] border border-border bg-bg px-3 py-2.5 text-center text-xs">
        <p className="font-semibold text-rarity-rare">{heading.name}</p>
        {state.minQuantity > 0 && (
          <p className="text-success">Item Quantity: +{state.minQuantity}% or more</p>
        )}
        {empty && <p className="py-3 text-muted">Avoid or want mods to see them here.</p>}
        {want.length > 0 && (
          <>
            <p className="mt-1 text-[10px] tracking-wide text-muted uppercase">
              {state.wantMode === 'any' && want.length > 1 ? 'Has at least one' : 'Has'}
            </p>
            {section(want, 'want')}
          </>
        )}
        {avoid.length > 0 && (
          <>
            <p className="mt-1 text-[10px] tracking-wide text-muted uppercase">Has none of</p>
            {section(avoid, 'avoid')}
          </>
        )}
      </div>
    </Card>
  );
}
