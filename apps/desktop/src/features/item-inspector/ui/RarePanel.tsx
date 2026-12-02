// Rare / magic price + refine filters on the page. The overlay is click-through, so editing lives here.
import { listingChaos, type TradeFilterRow } from '@uberexile/domain/market';
import { Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import { TRADE_LANES } from '@/core/net';
import { formatAge } from '@/shared/lib/time';
import { Button, Checkbox, cn, Input } from '@/shared/ui';
import { formatChaos } from '../format';
import type { InspectedItem } from '../recent-items';
import type { PopupTrade } from '../state';
import { searchRare } from '../store';
import { LinkButton } from './LinkButton';
import { TradeScope } from './TradeScope';
import { WaitingNote } from './WaitingNote';

const SOURCE_LABEL: Record<string, string> = {
  implicit: 'implicit',
  crafted: 'crafted',
  fractured: 'fractured',
  enchant: 'enchant',
  scourge: 'scourge',
};

function Summary({ trade }: { trade: PopupTrade }) {
  const { minChaos, medianChaos } = trade.summary;
  return (
    <div className="mb-3 flex flex-wrap items-end gap-6">
      <div className="flex flex-col">
        <span className="text-xs text-muted">Cheapest</span>
        <span className="font-mono text-lg text-chaos">
          {minChaos === null ? '–' : `${formatChaos(minChaos)} c`}
        </span>
      </div>
      <div className="flex flex-col">
        <span className="text-xs text-muted">Median of first {trade.listings.length}</span>
        <span className="font-mono">
          {medianChaos === null ? '–' : `${formatChaos(medianChaos)} c`}
        </span>
      </div>
      <div className="flex flex-col">
        <span className="text-xs text-muted">Matches</span>
        <span className="font-mono">{trade.total}</span>
      </div>
    </div>
  );
}

function RowEditor({
  rows,
  onChange,
}: {
  rows: TradeFilterRow[];
  onChange: (rows: TradeFilterRow[]) => void;
}) {
  const set = (i: number, patch: Partial<TradeFilterRow>) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <ul className="flex flex-col gap-1">
      {rows.map((r, i) => (
        <li key={`${r.statId}:${r.text}`} className="flex items-center gap-2 text-sm">
          <Checkbox
            size="sm"
            checked={r.enabled}
            onChange={(e) => set(i, { enabled: e.target.checked })}
            aria-label={`Use ${r.text}`}
          />
          <span className={cn('min-w-0 flex-1 truncate', !r.enabled && 'text-muted')}>
            {r.text}
            {SOURCE_LABEL[r.source] && (
              <span className="text-xs text-muted"> ({SOURCE_LABEL[r.source]})</span>
            )}
          </span>
          {r.value !== null && (
            <Input
              type="number"
              size="sm"
              width="w-20"
              step="any"
              value={r.min ?? ''}
              placeholder="min"
              onChange={(e) =>
                set(i, { min: e.target.value === '' ? null : Number(e.target.value) })
              }
              className="text-right font-mono"
              aria-label={`Minimum for ${r.text}`}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function Listings({ trade }: { trade: PopupTrade }) {
  if (trade.listings.length === 0) return null;
  const now = Date.now();
  return (
    // table-fixed so long seller names truncate instead of widening the column.
    <table className="mt-3 w-full table-fixed text-sm">
      <thead className="text-left text-xs text-muted">
        <tr>
          <th className="w-[45%] font-normal">Price</th>
          <th className="font-normal">Seller</th>
          <th className="w-20 text-right font-normal">Listed</th>
        </tr>
      </thead>
      <tbody>
        {trade.listings.map((l) => {
          const chaos = listingChaos(l.price, trade.divineChaos);
          const price = l.price ? `${l.price.amount} ${l.price.currency}` : '–';
          const approx =
            chaos !== null && l.price?.currency !== 'chaos' ? ` ≈ ${formatChaos(chaos)} c` : '';
          const seller = l.character ?? l.account;
          return (
            <tr key={l.id} className="border-t border-border">
              <td className="truncate py-0.5 font-mono" title={`${price}${approx}`}>
                {price}
                {approx && <span className="text-xs text-muted">{approx}</span>}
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
  );
}

/** Keyed by entry id on the page, so the edited rows reset when another check is selected. */
export function RarePanel({ entry }: { entry: InspectedItem & { trade: PopupTrade } }) {
  const { trade } = entry;
  const [rows, setRows] = useState(trade.rows);
  const [options, setOptions] = useState(trade.options);
  const loading = entry.status === 'loading';
  return (
    <div>
      {entry.status === 'priced' && <Summary trade={trade} />}
      <p className="mb-1 text-xs text-muted">
        Trade filters (min = 80 % of the roll). Change them and search again.
      </p>
      {loading && <WaitingNote labels={TRADE_LANES} />}
      <TradeScope item={entry.item} options={options} onChange={setOptions} />
      <RowEditor rows={rows} onChange={setRows} />
      {trade.unmapped.length > 0 && (
        <p className="mt-1 text-xs text-muted">Not searchable: {trade.unmapped.join(' · ')}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          disabled={loading}
          // One trade search + one fetch per click; ignored while a search is running.
          onClick={() => void searchRare(entry.id, { rows, options })}
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}{' '}
          Search
        </Button>
        {trade.tradeUrl && <LinkButton url={trade.tradeUrl} label="Open on trade" />}
      </div>
      <Listings trade={trade} />
    </div>
  );
}
