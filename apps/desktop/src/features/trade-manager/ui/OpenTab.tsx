// Open tab: the queue of open trades on the left (All / Selling / Buying), the picked one on the
// right as the answer card with where the item is below it.
import type { Trade } from '@uberexile/domain/whisper-trade';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings } from '@/core/settings';
import { formatClock } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { Button, Card, cn, ListItem, ListRail, RailLayout, Segmented } from '@/shared/ui';
import {
  currencyTone,
  filterOpenTrades,
  openTradeCounts,
  requestPrice,
  requestTitle,
  shortCurrency,
  type TradeFilter,
} from '../format';
import { ID } from '../id';
import { tradeLedger } from '../ledger-store';
import { playerInsight, tradeStatus } from '../open-tab';
import { tradeSettingsOwner } from '../settings';
import { tradeStore } from '../store';
import { TradeDetail } from './TradeDetail';

const shortDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const ledgerDay = (ms: number): string => shortDay.format(ms);

export function OpenTab() {
  const state = tradeStore.useStore();
  const history = tradeLedger.useStore((s) => s.value);
  const inHideout = sessionStore.useStore((s) => s.zone?.kind === 'hideout');
  const now = useNow();
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const [picked, setPicked] = useState<string | null>(null);
  const filter = settings.openFilter;
  const counts = openTradeCounts(state.trades);
  const shown = filterOpenTrades(state.trades, filter);
  const purchasesOff = filter === 'buying' && !settings.trackPurchases;
  // The picked trade stays selected when new ones arrive; gone or filtered out = the newest.
  const selected = shown.find((t) => t.id === picked) ?? shown[0] ?? null;

  return (
    <RailLayout
      rail={
        <ListRail
          aria-label="Queue"
          title="Queue"
          actions={
            <Segmented<TradeFilter>
              aria-label="Show trades"
              value={filter}
              onChange={(openFilter) => update({ openFilter })}
              options={[
                { value: 'all', label: `All ${counts.all}` },
                { value: 'selling', label: `Selling ${counts.selling}` },
                { value: 'buying', label: `Buying ${counts.buying}` },
              ]}
            />
          }
        >
          {purchasesOff && <PurchasesOffNotice />}
          {shown.length === 0 && !purchasesOff ? (
            <p className="px-1.5 py-2 text-sm text-muted">
              {counts.all === 0
                ? 'No open trades. Whispers appear here as soon as Client.txt shows them.'
                : 'No open trades in this filter.'}
            </p>
          ) : (
            shown.map((t) => (
              <TradeRow
                key={t.id}
                trade={t}
                now={now}
                inHideout={inHideout}
                picked={t.id === selected?.id}
                onPick={() => setPicked(t.id)}
              />
            ))
          )}
        </ListRail>
      }
    >
      {selected ? (
        <TradeDetail
          trade={selected}
          state={state}
          now={now}
          inHideout={inHideout}
          insight={playerInsight(selected, history, ledgerDay)}
        />
      ) : (
        <Card className="flex min-h-0 flex-1 items-center justify-center text-center text-sm text-muted">
          The trade you pick shows here: buttons, quick replies and the stash cell.
        </Card>
      )}
    </RailLayout>
  );
}

/** Buying filter while purchase tracking is off: say why it stays empty and where to turn it on. */
function PurchasesOffNotice() {
  const go = useNav((s) => s.go);
  return (
    <div className="mb-1 flex shrink-0 flex-col items-start gap-1.5 rounded-md border border-border bg-panel-2 px-2.5 py-2 text-sm">
      <p>Purchase tracking is off, so the trade whispers you send don't show up here.</p>
      <Button variant="primary" onClick={() => go(BUILTIN_PAGES.settings, ID)}>
        Turn it on in Settings
      </Button>
    </div>
  );
}

function TradeRow({
  trade,
  now,
  inHideout,
  picked,
  onPick,
}: {
  trade: Trade;
  now: number;
  inHideout: boolean;
  picked: boolean;
  onPick(): void;
}) {
  const price = requestPrice(trade.request);
  const selling = trade.direction === 'incoming';
  const Arrow = selling ? ArrowDownLeft : ArrowUpRight;
  const status = tradeStatus(trade, inHideout);
  return (
    <ListItem
      picked={picked}
      onPick={onPick}
      title={requestTitle(trade.request)}
      className={cn(
        'pl-4 text-sm motion-safe:animate-fade-in before:absolute before:inset-y-2.5 before:left-[5px] before:w-[3px] before:rounded-sm',
        selling ? 'before:bg-accent-strong' : 'before:bg-buy',
      )}
      label={requestTitle(trade.request)}
      trailing={
        price && (
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-text">
            <span
              className={cn('size-2 rounded-full bg-current', currencyTone(price.currency))}
              aria-hidden="true"
            />
            {price.amount} {shortCurrency(price.currency)}
          </span>
        )
      }
    >
      <span className="flex min-w-0 items-baseline justify-between gap-2 text-xs text-muted">
        <span className="flex min-w-0 items-center gap-[5px] truncate">
          <Arrow
            className={cn('size-3 shrink-0', selling ? 'text-accent-strong' : 'text-buy')}
            strokeWidth={2.6}
            aria-hidden="true"
          />
          {selling ? 'Selling to' : 'Buying from'}
          <b className="truncate font-semibold text-text/85">{trade.player}</b>
        </span>
        <span className="shrink-0 font-mono text-[11.5px]">
          {formatClock(now - trade.createdAt)}
        </span>
      </span>
      <span className={cn('truncate text-xs', status.here ? 'text-success' : 'text-muted')}>
        {status.text}
      </span>
    </ListItem>
  );
}
