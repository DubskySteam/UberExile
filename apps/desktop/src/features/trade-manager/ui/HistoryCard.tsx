// Finished trades (persisted): today's and this session's totals on top, then the recent trades
// or the daily totals, one at a time. The body scrolls inside the card so the page fits.
import { localDay } from '@uberexile/domain/whisper-trade';
import { useState } from 'react';
import { useNow } from '@/shared/lib/use-now';
import { Card, Segmented } from '@/shared/ui';
import { tradeLedger } from '../ledger-store';
import { DailyView } from './DailyView';
import { HistoryTiles } from './HistoryTiles';
import { RecentList } from './RecentList';

/** Day labels and "today" only need to follow the clock to the minute. */
const DAY_TICK_MS = 60_000;

type View = 'recent' | 'totals';
const VIEWS = [
  { value: 'recent' as const, label: 'Recent' },
  { value: 'totals' as const, label: 'Daily totals' },
];

export function HistoryCard() {
  const entries = tradeLedger.useStore((s) => s.value);
  const [view, setView] = useState<View>('recent');
  const now = useNow(DAY_TICK_MS);
  const today = localDay(now);
  const yesterday = localDay(new Date(now).setDate(new Date(now).getDate() - 1));
  return (
    <Card
      className="@container flex min-h-0 flex-col"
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
        <p className="text-sm text-muted">
          Finished trades are listed here, with what you earned today and this session.
        </p>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <HistoryTiles entries={entries} now={now} />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {view === 'recent' ? (
              <RecentList entries={entries} today={today} yesterday={yesterday} />
            ) : (
              <DailyView entries={entries} now={now} today={today} yesterday={yesterday} />
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
