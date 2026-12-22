// History tab: finished trades by day on the left, with the search and All / Sold / Bought on
// top; on the right what was sold in the last 7 days (today and this session below it, the best
// day, a way to make an image of it) and the sales per day. Totals stay per currency as traded:
// no conversion, no extra requests.
import {
  busiestDay,
  byCurrencyRank,
  type DayTotals,
  filterHistory,
  type HistoryEntry,
  type HistorySide,
  localDay,
  rangeTotals,
  startOfDay,
} from '@uberexile/domain/whisper-trade';
import { ArrowRight, Search } from 'lucide-react';
import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { sessionStore } from '@/core/session/main';
import { useNow } from '@/shared/lib/use-now';
import {
  AnswerCard,
  Button,
  cn,
  Input,
  Insight,
  ListRail,
  RailLayout,
  Segmented,
} from '@/shared/ui';
import { currencyTone, shortCurrency } from '../format';
import { tradeLedger } from '../ledger-store';
import { HistoryList } from './HistoryList';
import {
  bestDayInsight,
  dayLabel,
  formatAmount,
  formatShort,
  nextMidnight,
  salesPerDay,
  weekStart,
} from './history-format';
import { useHistoryQuery } from './history-query';
import { PerDayCard } from './PerDayCard';

/** Day labels and "today" only need to follow the clock to the minute. */
const DAY_TICK_MS = 60_000;
/** Finished trades listed (the list scrolls); the rest are counted under it. */
const RECENT = 200;
/** Export's page (its frozen feature id): opened with the trade history image picked. */
const EXPORT_PAGE = 'export';

export function HistoryTab() {
  const entries = tradeLedger.useStore((s) => s.value);
  const { text, side, set } = useHistoryQuery();
  const now = useNow(DAY_TICK_MS);
  const today = localDay(now);
  const shown = useMemo(() => filterHistory(entries, { text, side }), [entries, text, side]);
  const days = useMemo(() => salesPerDay(entries, now), [entries, now]);
  const firstHidden = shown[RECENT];

  return (
    <RailLayout
      rail={
        <ListRail
          aria-label="History"
          tools={<HistoryTools text={text} side={side} set={set} />}
          footer={
            firstHidden && (
              <span className="px-1.5 text-xs text-muted">
                {shown.length - RECENT} more on {dayLabel(localDay(firstHidden.finishedAt), today)}{' '}
                and earlier
              </span>
            )
          }
        >
          {entries.length === 0 ? (
            <p className="px-1.5 text-sm text-muted">
              Finished trades are listed here, with what you earned today and this session.
            </p>
          ) : shown.length === 0 ? (
            <p className="px-1.5 text-sm text-muted">No finished trade matches.</p>
          ) : (
            <HistoryList entries={shown.slice(0, RECENT)} today={today} side={side} />
          )}
        </ListRail>
      }
    >
      <EarnedCard entries={entries} now={now} days={days} today={today} />
      <PerDayCard days={days} today={today} best={busiestDay(days)?.day ?? null} />
    </RailLayout>
  );
}

function HistoryTools({
  text,
  side,
  set,
}: {
  text: string;
  side: HistorySide;
  set(patch: { text?: string; side?: HistorySide }): void;
}) {
  return (
    <>
      <div className="relative w-full">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search history"
          placeholder="Search history"
          width="w-full"
          className="pl-8"
          value={text}
          onChange={(e) => set({ text: e.target.value })}
        />
      </div>
      <Segmented<HistorySide>
        aria-label="Sold or bought"
        value={side}
        onChange={(v) => set({ side: v })}
        options={[
          { value: 'all', label: 'All' },
          { value: 'sold', label: 'Sold' },
          { value: 'bought', label: 'Bought' },
        ]}
      />
    </>
  );
}

const trades = (n: number) => `${n} ${n === 1 ? 'trade' : 'trades'}`;

function EarnedCard({
  entries,
  now,
  days,
  today,
}: {
  entries: readonly HistoryEntry[];
  now: number;
  days: DayTotals[];
  today: string;
}) {
  const go = useNav((s) => s.go);
  const sessionStart = sessionStore.useStore((s) => s.startedAt);
  const to = nextMidnight(now);
  const sold = (from: number) => rangeTotals(entries, { from, to, side: 'sold' });
  const week = sold(weekStart(now));
  const rows = [
    { label: 'Today', t: sold(startOfDay(now)) },
    { label: 'This session', t: sold(sessionStart) },
  ];
  const insight = bestDayInsight(busiestDay(days), today);
  return (
    <AnswerCard
      title="Earned · last 7 days"
      actions={<span className="text-xs text-muted">sold only</span>}
      aria-label="Earned in the last 7 days"
      className="flex flex-col gap-2.5"
    >
      <div className="flex items-end gap-5.5">
        {week.earned.length === 0 ? (
          <p className="text-[15px] text-muted">Nothing sold in the last 7 days.</p>
        ) : (
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {byCurrencyRank(week.earned).map((a, i) => (
              <span
                key={a.currency}
                className={cn(
                  'flex items-baseline gap-2',
                  i > 0 && 'ml-2.5',
                  currencyTone(a.currency),
                )}
              >
                <span
                  className={cn(
                    'font-mono leading-none font-bold',
                    i === 0 ? 'text-[44px]' : 'text-[34px]',
                  )}
                >
                  {formatAmount(a.amount)}
                </span>
                <span className="text-[15px] font-semibold">{shortCurrency(a.currency)}</span>
              </span>
            ))}
          </p>
        )}
        <p className="ml-auto shrink-0 text-right text-[13px] text-muted">
          <b className="font-mono text-text">{week.trades}</b>{' '}
          {week.trades === 1 ? 'item' : 'items'} sold
          <br />
          <b className="font-mono text-text">
            {formatAmount(Math.round((week.trades / 7) * 10) / 10)}
          </b>{' '}
          a day
        </p>
      </div>
      <ul>
        {rows.map(({ label, t }) => (
          <li
            key={label}
            className="flex h-[30px] items-baseline gap-3 border-t border-border pt-1.5 text-[13.5px]"
          >
            <span className="flex-1 text-muted">
              {label} · {trades(t.trades)}
            </span>
            <b className="font-mono font-semibold">
              {t.earned.length > 0 ? formatShort(t.earned) : '–'}
            </b>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">{insight && <Insight>{insight}</Insight>}</div>
        <Button
          className="h-[34px] shrink-0 rounded-[7px] px-3.5 text-[13px] font-semibold"
          onClick={() => go(EXPORT_PAGE, 'trade')}
        >
          Make an image
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
    </AnswerCard>
  );
}
