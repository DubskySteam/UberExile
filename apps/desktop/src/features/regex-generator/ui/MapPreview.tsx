import type { MapMod, MapModSet } from '@uberexile/domain/regex';
import { X } from 'lucide-react';
import { cn } from '@/shared/ui';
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
 * Item-tooltip style preview of what the search looks for: wanted mods green, avoided mods red
 * (struck through), mods that are hit too muted. Clicking a mod removes it from the selection.
 */
export function MapPreview({
  state,
  mods,
  alsoMatches,
  onRemove,
}: {
  state: MapsState;
  mods: readonly MapMod[];
  alsoMatches: readonly string[];
  onRemove: (id: string) => void;
}) {
  const byId = new Map(mods.map((m) => [m.id, m]));
  const pick = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((m): m is MapMod => m !== undefined);
  const want = pick(state.want);
  const avoid = pick(state.avoid);
  const also = pick(alsoMatches);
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
    <div className="rounded border border-accent/40 bg-bg text-sm shadow-lg">
      <div className="border-b border-accent/40 bg-panel-2 px-3 py-2 text-center">
        <p className="font-semibold text-accent">{heading.name}</p>
        {heading.tier && <p className="text-xs text-muted">{heading.tier}</p>}
      </div>
      <div className="flex flex-col gap-1 px-3 py-2">
        {state.minQuantity > 0 && (
          <p className="text-center text-divine">Item Quantity: +{state.minQuantity}% or more</p>
        )}
        {empty && (
          <p className="py-4 text-center text-xs text-muted">
            Click the left side of a mod to want it, the right side to avoid it.
          </p>
        )}
        {want.length > 0 && (
          <>
            <p className="mt-1 text-center text-[11px] text-muted uppercase">
              {state.wantMode === 'any' && want.length > 1 ? 'Has at least one' : 'Has'}
            </p>
            {section(want, 'want')}
          </>
        )}
        {avoid.length > 0 && (
          <>
            <p className="mt-1 text-center text-[11px] text-muted uppercase">Has none of</p>
            {section(avoid, 'avoid')}
          </>
        )}
        {also.length > 0 && (
          <p className="mt-1 text-center text-xs text-muted italic">
            Also matched (same text):{' '}
            {also.map((m) => m.lines.map(lineText).join(' / ')).join(', ')}
          </p>
        )}
      </div>
    </div>
  );
}
