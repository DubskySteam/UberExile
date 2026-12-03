// Overlay popup: the trade rows of a rare / magic check as tickable mods. Ticking only edits a
// local draft; "Search again" sends the ticks to the main window, which searches once per click.
import type { ParsedItem } from '@uberexile/domain/item';
import type { TradeFilterRow } from '@uberexile/domain/market';
import { Loader2, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';
import { dispatch } from '@/core/sync';
import { Checkbox, cn } from '@/shared/ui';
import { modsChanged, rowsKey, tierFor } from '../../popup-mods';
import { INSPECTOR_STORE } from '../../state';

const SOURCE_TAG: Record<string, string> = {
  implicit: 'implicit',
  crafted: 'crafted',
  fractured: 'fractured',
  enchant: 'enchant',
};

/** The ticks the user is editing; dropped when another check shows or a search finished. */
export function useModDraft(seq: number, rows: readonly TradeFilterRow[]) {
  const key = rowsKey(seq, rows);
  const [draft, setDraft] = useState<{ key: string; enabled: boolean[] } | null>(null);
  const enabled = draft?.key === key ? draft.enabled : rows.map((r) => r.enabled);
  return {
    enabled,
    changed: modsChanged(rows, enabled),
    count: enabled.filter(Boolean).length,
    toggle: (i: number) => setDraft({ key, enabled: enabled.map((v, j) => (j === i ? !v : v)) }),
    reset: () => setDraft(null),
  };
}

export type ModDraft = ReturnType<typeof useModDraft>;

/** A mod's tag: its source when not explicit, else its tier (advanced copy only). */
export const modTag = (source: string, tier: number | undefined): string | null =>
  SOURCE_TAG[source] ?? (tier === undefined ? null : `T${tier}`);

const tag = (item: ParsedItem | undefined, row: TradeFilterRow) =>
  modTag(row.source, tierFor(item, row));

/** One row per searchable mod: tick, text, source or tier, the minimum the search uses. */
export function ModList({
  rows,
  draft,
  item,
}: {
  rows: readonly TradeFilterRow[];
  draft: ModDraft;
  item?: ParsedItem;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {rows.map((r, i) => {
        const on = draft.enabled[i] ?? false;
        const t = tag(item, r);
        return (
          <li key={`${r.statId}:${r.text}`}>
            <Checkbox
              size="sm"
              checked={on}
              onChange={() => draft.toggle(i)}
              className={cn(
                'w-full items-start rounded px-1 py-0.5 text-xs hover:bg-panel-2 [&>input]:mt-0.5',
                !on && 'opacity-50',
              )}
              label={
                <span className="flex min-w-0 flex-1 justify-between gap-2">
                  <span className={r.source === 'crafted' ? 'text-mod-crafted' : 'text-mod'}>
                    {r.text}
                  </span>
                  <span className="whitespace-nowrap text-[10px] text-muted">
                    {t}
                    {t && r.min !== null && ' · '}
                    {r.min !== null && <span className="font-mono">≥{r.min}</span>}
                  </span>
                </span>
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

/** "Search again · N mods" + undo, only after a change. One search per click (main window). */
export function SearchAgain({
  seq,
  draft,
  loading,
  className,
}: {
  seq: number;
  draft: ModDraft;
  loading: boolean;
  className?: string;
}) {
  if (!draft.changed) return null;
  return (
    <div className={cn('flex gap-1.5', className)}>
      <button
        type="button"
        disabled={loading}
        className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-accent px-2 py-1 text-xs font-semibold text-bg hover:bg-accent-strong disabled:opacity-60"
        onClick={() => dispatch(INSPECTOR_STORE, 'requestSearch', { seq, enabled: draft.enabled })}
      >
        {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Search className="size-3.5" />}
        Search again · {draft.count} {draft.count === 1 ? 'mod' : 'mods'}
      </button>
      <button
        type="button"
        aria-label="Undo the mod changes"
        title="Undo the mod changes"
        disabled={loading}
        className="flex items-center rounded-md border border-border px-2 text-text hover:bg-panel-2 disabled:opacity-60"
        onClick={draft.reset}
      >
        <RotateCcw className="size-3.5" />
      </button>
    </div>
  );
}
