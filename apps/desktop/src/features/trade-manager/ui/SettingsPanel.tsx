// Trade Manager section on the Settings page: notification sounds and message templates. The
// overlay panel's options are on the Overlays page (WidgetSettings).
import type { SoundId } from '@/core/notify';
import { useFeatureSettings } from '@/core/settings';
import { Card, Checkbox, Slider } from '@/shared/ui';
import { tradeSettingsOwner } from '../settings';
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
        <Checkbox
          label="Track my purchases (trade whispers I send)"
          checked={settings.trackPurchases}
          onChange={(e) => update({ trackPurchases: e.target.checked })}
        />
        <p className="mt-2 text-xs text-muted">When a new incoming trade whisper arrives:</p>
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
        <TemplateSettings />
      </div>
    </Card>
  );
}
