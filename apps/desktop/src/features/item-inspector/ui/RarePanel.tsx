// Rare / magic on the page: the item and its trade filters in one list (each mod row is its
// filter: tick, tier, minimum), the search scope and Search, next to the listings it found.
// The overlay is click-through, so editing minimums and scope lives here.
import { listingChaos, type TradeFilterRow } from '@uberexile/domain/market';
import { Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import { TRADE_LANES } from '@/core/net';
import { formatAge } from '@/shared/lib/time';
import { Button, Checkbox, cn, Input } from '@/shared/ui';
import { formatChaos } from '../format';
import { modTag, tierFor } from '../popup-mods';
import type { InspectedItem } from '../recent-items';
import type { PopupTrade } from '../state';
import { searchRare } from '../store';
import { LinkButton } from './LinkButton';
import { TradeScope } from './TradeScope';
import { WaitingNote } from './WaitingNote';
import { ListingStrip } from './widgets/ListingStrip';

const CAPTION = 'font-semibold text-[11px] tracking-widest text-muted uppercase';

const PRICE_TONE: Record<string, string> = { chaos: 'text-chaos', divine: 'text-divine' };

const MOD_TEXT: Record<string, string> = {
  crafted: 'text-mod-crafted',
  enchant: 'text-mod-crafted',
  fractured: 'text-mod-fractured',
};

function ModRows({
  entry,
  rows,
  onChange,
}: {
  entry: InspectedItem & { trade: PopupTrade };
  rows: TradeFilterRow[];
  onChange: (rows: TradeFilterRow[]) => void;
}) {
  const set = (i: number, patch: Partial<TradeFilterRow>) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <ul className="flex flex-col">
      {rows.map((r, i) => {
        const tag = modTag(r.source, tierFor(entry.item, r));
        return (
          <li
            key={`${r.statId}:${r.text}`}
            className={cn(
              'grid grid-cols-[auto_minmax(0,1fr)_auto_4.5rem] items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-panel-2',
              !r.enabled && 'opacity-50',
            )}
          >
            <Checkbox
              size="sm"
              checked={r.enabled}
              onChange={(e) => set(i, { enabled: e.target.checked })}
              aria-label={`Use ${r.text}`}
            />
            <span className={cn('truncate', MOD_TEXT[r.source] ?? 'text-mod')} title={r.text}>
              {r.text}
            </span>
            <span className="text-[10px] whitespace-nowrap text-muted">{tag}</span>
            {r.value !== null ? (
              <Input
                type="number"
                size="sm"
                width="w-full"
                step="any"
                value={r.min ?? ''}
                placeholder="min"
                onChange={(e) =>
                  set(i, { min: e.target.value === '' ? null : Number(e.target.value) })
                }
                className="text-right font-mono"
                aria-label={`Minimum for ${r.text}`}
              />
            ) : (
              <span />
            )}
          </li>
        );
      })}
      {entry.trade.unmapped.map((text) => (
        <li
          key={`unmapped:${text}`}
          className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-2 px-1.5 py-1 text-sm"
          title="The trade site has no filter for this mod"
        >
          <span />
          <span className="truncate text-muted">{text}</span>
          <span className="text-[10px] text-muted">not searchable</span>
        </li>
      ))}
    </ul>
  );
}

function Listings({ trade }: { trade: PopupTrade }) {
  if (trade.listings.length === 0)
    return <p className="py-8 text-center text-sm text-muted">No listings to show.</p>;
  const now = Date.now();
  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div>
        <p className={cn(CAPTION, 'mb-2')}>First {trade.listings.length} listings</p>
        <ListingStrip
          listings={trade.listings}
          medianChaos={trade.summary.medianChaos}
          rates={trade.rates}
        />
      </div>
      {/* table-fixed so long seller names truncate instead of widening the column. */}
      <table className="w-full table-fixed text-sm">
        <thead className="text-left text-[11px] text-muted uppercase tracking-wide">
          <tr>
            <th className="w-[45%] pb-1.5 font-semibold">Price</th>
            <th className="pb-1.5 font-semibold">Seller</th>
            <th className="w-16 pb-1.5 text-right font-semibold">Listed</th>
          </tr>
        </thead>
        <tbody>
          {trade.listings.map((l) => {
            const chaos = listingChaos(l.price, trade.rates ?? { divine: trade.divineChaos ?? 0 });
            const price = l.price ? `${l.price.amount} ${l.price.currency}` : '–';
            const approx =
              chaos !== null && l.price?.currency !== 'chaos' ? ` ≈ ${formatChaos(chaos)} c` : '';
            const seller = l.character ?? l.account;
            return (
              <tr key={l.id} className="border-border/60 border-t">
                <td
                  className={cn('truncate py-1.5 font-mono', PRICE_TONE[l.price?.currency ?? ''])}
                  title={`${price}${approx}`}
                >
                  {price}
                  {approx && <span className="font-sans text-xs text-muted">{approx}</span>}
                </td>
                <td className="truncate" title={seller ?? undefined}>
                  {seller}
                </td>
                <td className="text-right text-muted">{formatAge(l.indexed, now)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Keyed by entry id on the page, so the edited rows reset when another check is selected. */
export function RarePanel({ entry }: { entry: InspectedItem & { trade: PopupTrade } }) {
  const { trade } = entry;
  const [rows, setRows] = useState(trade.rows);
  const [options, setOptions] = useState(trade.options);
  const loading = entry.status === 'loading';
  const count = rows.filter((r) => r.enabled).length;
  return (
    <div className="grid min-h-0 flex-1 gap-6 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @2xl:grid-rows-[minmax(0,1fr)]">
      <section aria-label="Item and search filters" className="flex min-h-0 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className={CAPTION}>Item &amp; search filters</p>
          <p className="text-xs text-muted">min = 80% of the roll</p>
        </div>
        {entry.message && (
          <p className={cn('text-sm', entry.status === 'unpriced' ? 'text-muted' : 'text-danger')}>
            {entry.message}
          </p>
        )}
        <TradeScope item={entry.item} options={options} onChange={setOptions} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <ModRows entry={entry} rows={rows} onChange={setRows} />
        </div>
        {loading && <WaitingNote labels={TRADE_LANES} />}
        <div className="flex shrink-0 items-center gap-2 border-t border-border pt-3">
          <p className="min-w-0 flex-1 text-xs text-muted">
            {count} of {rows.length} mods · one search per click
          </p>
          {trade.tradeUrl && (
            <LinkButton
              compact
              url={trade.tradeUrl}
              label="Open on trade"
              title="The last search on trade"
            />
          )}
          <Button
            variant="primary"
            disabled={loading}
            // One trade search + one fetch per click; ignored while a search is running.
            onClick={() => void searchRare(entry.id, { rows, options })}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Search again
          </Button>
        </div>
      </section>
      <section aria-label="Listings" className="min-h-0 overflow-y-auto">
        <Listings trade={trade} />
      </section>
    </div>
  );
}
