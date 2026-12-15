// The trade panel's options on the Overlays page: which trades it shows and how many.
import { useFeatureSettings } from '@/core/settings';
import type { WidgetSettings } from '@/core/widgets';
import { Segmented, Slider } from '@/shared/ui';
import type { TradeFilter } from '../format';
import { tradeSettingsOwner } from '../settings';
import { OVERLAY_TRADES } from '../state';

const FILTER_LABEL: Record<TradeFilter, string> = {
  all: 'All trades',
  selling: 'Selling',
  buying: 'Buying',
};

function Options() {
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-start gap-1.5">
        <span className="text-muted">Show</span>
        <Segmented<TradeFilter>
          aria-label="Trades shown in the overlay"
          value={settings.overlayFilter}
          onChange={(overlayFilter) => update({ overlayFilter })}
          options={[
            { value: 'all', label: 'All trades' },
            { value: 'selling', label: 'Selling (incoming)', title: 'Whispers from buyers' },
            { value: 'buying', label: 'Buying (outgoing)', title: 'Whispers you sent' },
          ]}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-muted">At most</span>
        <div className="flex items-center gap-3">
          <Slider
            min={OVERLAY_TRADES.min}
            max={OVERLAY_TRADES.max}
            step={1}
            value={settings.overlayTrades}
            aria-label="Most trades in the overlay"
            onChange={(e) => update({ overlayTrades: Number(e.target.value) })}
            className="w-40"
          />
          <span className="font-mono tabular-nums">{settings.overlayTrades}</span>
          <span className="text-muted">{settings.overlayTrades === 1 ? 'trade' : 'trades'}</span>
        </div>
      </div>
      <p className="text-xs text-muted">
        The rest wait in the main window; the panel says how many.
      </p>
    </div>
  );
}

function Summary() {
  const [settings] = useFeatureSettings(tradeSettingsOwner);
  return (
    <>
      {FILTER_LABEL[settings.overlayFilter]} · at most {settings.overlayTrades}
    </>
  );
}

export const tradePanelSettings: WidgetSettings = { Options, Summary };
