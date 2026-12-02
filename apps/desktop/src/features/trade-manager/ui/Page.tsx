// Trade Manager page: open trades beside the history; both scroll inside their card so the page
// fits. Narrow content area: stacked, sharing the height evenly.
import { isOpenTrade } from '@uberexile/domain/whisper-trade';
import { stashToggleFor } from '@/core/stash-highlight';
import { stashHighlight } from '@/core/stash-highlight/main';
import { useNow } from '@/shared/lib/use-now';
import { Card } from '@/shared/ui';
import { visibleTrades } from '../format';
import { tradeStore } from '../store';
import { HistoryCard } from './HistoryCard';
import { TradeActions } from './widgets/TradeActions';
import { TradeCard } from './widgets/TradeCard';

/** "2m ago" only needs a refresh every 30 s. */
const AGE_TICK_MS = 30_000;

export function TradeManagerPage() {
  const state = tradeStore.useStore();
  const now = useNow(AGE_TICK_MS);
  const highlighted = stashHighlight.useStore((s) => s.target?.tradeId ?? null);
  const shown = visibleTrades(state.trades);
  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-4 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @3xl:grid-rows-[minmax(0,1fr)]">
        <Card fill title={`Trades (${shown.length})`}>
          {shown.length === 0 ? (
            <p className="text-sm text-muted">
              No trades yet. Whispers appear here as soon as Client.txt shows them.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {shown.map((t) => (
                <TradeCard
                  key={t.id}
                  trade={t}
                  now={now}
                  stashActive={highlighted === t.id}
                  onStash={
                    isOpenTrade(t)
                      ? stashToggleFor(t, (s) => stashHighlight.dispatch('toggle', s))
                      : undefined
                  }
                  actions={
                    isOpenTrade(t) ? (
                      <TradeActions
                        trade={t}
                        state={state}
                        onRequest={(req) => tradeStore.dispatch('request', req)}
                        onDismiss={() =>
                          tradeStore.dispatch('input', {
                            type: 'dismissed',
                            id: t.id,
                            at: Date.now(),
                          })
                        }
                      />
                    ) : undefined
                  }
                />
              ))}
            </div>
          )}
        </Card>
        <HistoryCard />
      </div>
    </div>
  );
}
