// Trade Manager section on the Settings page: notification sounds, overlay panel, templates.
import type { SoundId } from '@/core/notify';
import { useFeatureSettings } from '@/core/settings';
import { Card, Checkbox, Segmented, Slider } from '@/shared/ui';
import type { TradeFilter } from '../format';
import { tradeSettingsOwner } from '../settings';
import { OVERLAY_TRADES } from '../state';
import { SoundPicker } from './SoundPicker';
import { TemplateSettings } from './TemplateSettings';

/** One event: its on/off checkbox on the left, its sound on the right. */
function SoundRow({
  label,
  enabled,
  sound,
  volume,
  onToggle,
  onSound,
}: {
  label: string;
  enabled: boolean;
  sound: SoundId;
  volume: number;
  onToggle(on: boolean): void;
  onSound(sound: SoundId): void;
}) {
  return (
    <div className="flex max-w-xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <Checkbox label={label} checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
      <SoundPicker
        label={`Sound: ${label}`}
        value={sound}
        volume={volume}
        disabled={!enabled}
        onChange={onSound}
      />
    </div>
  );
}

export function TradeSettingsPanel() {
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const { notify, sounds } = settings;
  const setNotify = (patch: Partial<typeof notify>) => update({ notify: { ...notify, ...patch } });
  const setSounds = (patch: Partial<typeof sounds>) => update({ sounds: { ...sounds, ...patch } });
  const { buyerArrived, tradeDone } = sounds;
  const anySound = notify.sound || buyerArrived.enabled || tradeDone.enabled;
  return (
    <Card title="Trade Manager">
      <div className="flex flex-col gap-2 text-sm">
        <p className="text-xs text-muted">When a new incoming trade whisper arrives:</p>
        <SoundRow
          label="Play a sound"
          enabled={notify.sound}
          sound={sounds.newTrade}
          volume={notify.volume}
          onToggle={(on) => setNotify({ sound: on })}
          onSound={(newTrade) => setSounds({ newTrade })}
        />
        <Checkbox
          label="Flash the taskbar button"
          checked={notify.flash}
          onChange={(e) => setNotify({ flash: e.target.checked })}
        />
        <p className="mt-2 text-xs text-muted">Later in an incoming trade:</p>
        <SoundRow
          label="The buyer joins your area"
          enabled={buyerArrived.enabled}
          sound={buyerArrived.sound}
          volume={notify.volume}
          onToggle={(enabled) => setSounds({ buyerArrived: { ...buyerArrived, enabled } })}
          onSound={(sound) => setSounds({ buyerArrived: { ...buyerArrived, sound } })}
        />
        <SoundRow
          label="The trade is done"
          enabled={tradeDone.enabled}
          sound={tradeDone.sound}
          volume={notify.volume}
          onToggle={(enabled) => setSounds({ tradeDone: { ...tradeDone, enabled } })}
          onSound={(sound) => setSounds({ tradeDone: { ...tradeDone, sound } })}
        />
        <div className="mt-1 flex items-center gap-2">
          <span className="text-muted">Volume</span>
          <Slider
            min={0}
            max={1}
            step={0.05}
            value={notify.volume}
            disabled={!anySound}
            aria-label="Volume of the trade sounds"
            onChange={(e) => setNotify({ volume: Number(e.target.value) })}
            className="w-40"
          />
        </div>
        <p className="mt-2 text-xs text-muted">In the overlay panel:</p>
        <div className="flex items-center gap-2">
          <span className="w-16 text-muted">Show</span>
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
        <div className="flex items-center gap-2">
          <span className="w-16 text-muted">At most</span>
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
        <p className="text-xs text-muted">
          The rest wait in the main window; the panel says how many.
        </p>
        <TemplateSettings />
      </div>
    </Card>
  );
}
