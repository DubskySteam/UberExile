// Finished trades (persisted): recent trades or totals per currency per day, one at a time; the
// list scrolls inside the card so the page fits.
import { dailyTotals, type HistoryEntry, pricePaid } from '@uberexile/domain/whisper-trade';
import { useMemo, useState } from 'react';
import { Card, cn, Segmented } from '@/shared/ui';
import { currencyTone, formatPrice, requestTitle } from '../format';
import { tradeLedger } from '../ledger-store';

/** Recent finished trades listed (the card scrolls; the file keeps the last 500). */
const RECENT = 100;

type View = 'recent' | 'totals';
const VIEWS = [
  { value: 'recent' as const, label: 'Recent' },
  { value: 'totals' as const, label: 'Daily totals' },
];

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ''));

export function HistoryCard() {
  const entries = tradeLedger.useStore((s) => s.value);
  const [view, setView] = useState<View>('recent');
  return (
    <Card
      fill
      title={`History (${entries.length})`}
      actions={
        entries.length > 0 ? (
          <Segmented<View>
            aria-label="History view"
            value={view}
            onChange={setView}
            options={VIEWS}
          />
        ) : undefined
      }
    >
      {entries.length === 0 ? (
        <p className="text-sm text-muted">Finished trades are listed here.</p>
      ) : view === 'recent' ? (
        <RecentTrades entries={entries} />
      ) : (
        <DailyTotals entries={entries} />
      )}
    </Card>
  );
}

function RecentTrades({ entries }: { entries: readonly HistoryEntry[] }) {
  return (
    <ul className="flex flex-col gap-1 text-xs">
      {entries.slice(0, RECENT).map((e) => {
        const price = pricePaid(e.request);
        return (
          <li key={e.id} className="flex items-baseline gap-2">
            <span className="w-32 shrink-0 text-muted">
              {new Date(e.finishedAt).toLocaleString()}
            </span>
            <span className="truncate">
              {e.direction === 'incoming' ? 'sold to' : 'bought from'} {e.player}:{' '}
              {requestTitle(e.request)}
            </span>
            {price && (
              <span className={cn('ml-auto shrink-0 font-mono', currencyTone(price.currency))}>
                {formatPrice(price)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function DailyTotals({ entries }: { entries: readonly HistoryEntry[] }) {
  const totals = useMemo(() => dailyTotals(entries), [entries]);
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-panel text-left text-xs text-muted">
        <tr>
          <th className="py-1 font-normal">Day</th>
          <th className="font-normal">Currency</th>
          <th className="text-right font-normal">Earned</th>
          <th className="text-right font-normal">Spent</th>
          <th className="text-right font-normal">Trades</th>
        </tr>
      </thead>
      <tbody>
        {totals.map((t) => (
          <tr key={`${t.day}-${t.currency}`} className="border-t border-border">
            <td className="py-1 text-muted">{t.day}</td>
            <td className={currencyTone(t.currency)}>{t.currency}</td>
            <td className="text-right font-mono text-success">{fmt(t.earned)}</td>
            <td className="text-right font-mono text-danger">{fmt(t.spent)}</td>
            <td className="text-right font-mono text-muted">{t.trades}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
