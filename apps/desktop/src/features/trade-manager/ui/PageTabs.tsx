// Page header: Open (with the open trade count) | History, remembered; on History also the
// search box and the All / Sold / Bought filter.
import type { HistorySide } from '@uberexile/domain/whisper-trade';
import { Search } from 'lucide-react';
import { useFeatureSettings } from '@/core/settings';
import { Input, Segmented } from '@/shared/ui';
import { type TradePageTab, tradeSettingsOwner } from '../settings';
import { useOpenTradeCount } from '../store';
import { useHistoryQuery } from './history-query';

export function PageTabs() {
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const open = useOpenTradeCount();
  return (
    <>
      <Segmented<TradePageTab>
        aria-label="Trade Manager view"
        value={settings.pageTab}
        onChange={(pageTab) => update({ pageTab })}
        options={[
          { value: 'open', label: open > 0 ? `Open · ${open}` : 'Open' },
          { value: 'history', label: 'History' },
        ]}
      />
      {settings.pageTab === 'history' && <HistoryControls />}
    </>
  );
}

function HistoryControls() {
  const { text, side, set } = useHistoryQuery();
  return (
    <div className="ml-auto flex items-center gap-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search history"
          placeholder="Item or player"
          width="w-56"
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
    </div>
  );
}
