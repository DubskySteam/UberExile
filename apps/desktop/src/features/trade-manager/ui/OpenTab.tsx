// Open tab: filter + open trades on the left, the selected one in detail on the right.
// Narrow content area: list above detail.
import type { Trade } from '@uberexile/domain/whisper-trade';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { useFeatureSettings } from '@/core/settings';
import { formatAgo } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { Badge, Button, cn, Segmented } from '@/shared/ui';
import {
  currencyTone,
  filterOpenTrades,
  formatPrice,
  openTradeCounts,
  requestPrice,
  requestTitle,
  STATE_BADGE,
  type TradeFilter,
} from '../format';
import { ID } from '../id';
import { tradeSettingsOwner } from '../settings';
import { tradeStore } from '../store';
import { TradeDetail } from './TradeDetail';

/** "2m ago" only needs a refresh every 30 s. */
const AGE_TICK_MS = 30_000;

export function OpenTab() {
  const state = tradeStore.useStore();
  const now = useNow(AGE_TICK_MS);
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const [picked, setPicked] = useState<string | null>(null);
  const filter = settings.openFilter;
  const counts = openTradeCounts(state.trades);
  const shown = filterOpenTrades(state.trades, filter);
  const purchasesOff = filter === 'buying' && !settings.trackPurchases;
  // The picked trade stays selected when new ones arrive; gone or filtered out = the newest.
  const selected = shown.find((t) => t.id === picked) ?? shown[0] ?? null;

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] gap-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @3xl:grid-rows-[minmax(0,1fr)]">
        <section className="flex min-h-0 flex-col gap-1 rounded-lg border border-border bg-panel p-3">
          <Segmented<TradeFilter>
            aria-label="Show trades"
            className="mb-1.5 w-full shrink-0 *:flex-1 *:justify-center"
            value={filter}
            onChange={(openFilter) => update({ openFilter })}
            options={[
              { value: 'all', label: `All ${counts.all}` },
              { value: 'selling', label: `Selling ${counts.selling}` },
              { value: 'buying', label: `Buying ${counts.buying}` },
            ]}
          />
          {purchasesOff && <PurchasesOffNotice />}
          <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
            {shown.length === 0 ? (
              <li hidden={purchasesOff} className="px-1.5 py-2 text-muted text-sm">
                {counts.all === 0
                  ? 'No open trades. Whispers appear here as soon as Client.txt shows them.'
                  : 'No open trades in this filter.'}
              </li>
            ) : (
              shown.map((t) => (
                <li key={t.id}>
                  <TradeRow
                    trade={t}
                    now={now}
                    selected={t.id === selected?.id}
                    onSelect={() => setPicked(t.id)}
                  />
                </li>
              ))
            )}
          </ul>
          <p className="shrink-0 px-1.5 pt-1 text-muted text-xs">
            Finished and dismissed trades move to History.
          </p>
        </section>
        {selected ? (
          <TradeDetail trade={selected} state={state} now={now} />
        ) : (
          <section className="flex min-h-0 items-center justify-center rounded-lg border border-border bg-panel p-6 text-center text-muted text-sm">
            The trade you pick shows here: buttons, quick replies and the stash cell.
          </section>
        )}
      </div>
    </div>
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
  selected,
  onSelect,
}: {
  trade: Trade;
  now: number;
  selected: boolean;
  onSelect(): void;
}) {
  const price = requestPrice(trade.request);
  const badge = STATE_BADGE[trade.state];
  const selling = trade.direction === 'incoming';
  const Arrow = selling ? ArrowDownLeft : ArrowUpRight;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'flex w-full flex-col gap-0.5 rounded-md border px-2.5 py-2 text-left text-sm transition-colors motion-safe:animate-fade-in',
        selected ? 'border-accent/50 bg-panel-2' : 'border-transparent hover:bg-panel-2/60',
      )}
    >
      <span className="flex w-full items-center gap-1.5">
        <Arrow
          className="size-3.5 shrink-0 text-muted"
          aria-label={selling ? 'Selling' : 'Buying'}
        />
        <span className="truncate font-semibold">{trade.player}</span>
        <span className="shrink-0 text-muted">{formatAgo(now - trade.createdAt)}</span>
        <span className="ml-auto">
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </span>
      </span>
      <span className="flex w-full gap-2">
        <span className="min-w-0 flex-1 truncate">{requestTitle(trade.request)}</span>
        {price && (
          <span className={cn('shrink-0 font-mono', currencyTone(price.currency))}>
            {formatPrice(price)}
          </span>
        )}
      </span>
    </button>
  );
}
