// Page header: a chip for the open tab (buyers with you, or sales in the last 7 days), then
// Open (with the open trade count) | History, remembered.
import { rangeTotals } from '@uberexile/domain/whisper-trade';
import { sessionStore } from '@/core/session/main';
import { useFeatureSettings } from '@/core/settings';
import { useNow } from '@/shared/lib/use-now';
import { HeaderTabs, PageChip } from '@/shared/ui';
import { tradeLedger } from '../ledger-store';
import { buyersHere } from '../open-tab';
import { type TradePageTab, tradeSettingsOwner } from '../settings';
import { tradeStore, useOpenTradeCount } from '../store';
import { nextMidnight, weekStart } from './history-format';

export function PageTabs() {
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const open = useOpenTradeCount();
  return (
    <>
      {settings.pageTab === 'history' ? <SoldChip /> : <BuyersChip />}
      <HeaderTabs<TradePageTab>
        aria-label="Trade Manager view"
        value={settings.pageTab}
        onChange={(pageTab) => update({ pageTab })}
        tabs={[
          { value: 'open', label: open > 0 ? `Open · ${open}` : 'Open' },
          { value: 'history', label: 'History' },
        ]}
      />
    </>
  );
}

/** Only while someone who wants to buy is with you. */
function BuyersChip() {
  const here = tradeStore.useStore((s) => buyersHere(s.trades));
  const inHideout = sessionStore.useStore((s) => s.zone?.kind === 'hideout');
  if (here === 0) return null;
  return (
    <PageChip>
      <span className="size-2 rounded-full bg-success" aria-hidden="true" />
      {here} {here === 1 ? 'buyer' : 'buyers'} {inHideout ? 'in your hideout' : 'in your area'}
    </PageChip>
  );
}

function SoldChip() {
  const entries = tradeLedger.useStore((s) => s.value);
  const now = useNow(60_000);
  const sold = rangeTotals(entries, {
    from: weekStart(now),
    to: nextMidnight(now),
    side: 'sold',
  }).trades;
  return (
    <PageChip>
      <b className="font-mono">{sold}</b> sold in the last 7 days
    </PageChip>
  );
}
