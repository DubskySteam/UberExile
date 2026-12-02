// Trade Manager section on the Settings page: notifications and message templates.
import { useFeatureSettings } from '@/core/settings';
import { Checkbox, Slider } from '@/shared/ui';
import { tradeSettingsOwner } from '../settings';
import { SoundPicker } from './SoundPicker';
import { TemplateSettings } from './TemplateSettings';

export function TradeSettingsPanel() {
  const [settings, update] = useFeatureSettings(tradeSettingsOwner);
  const { notify, sounds } = settings;
  const setNotify = (patch: Partial<typeof notify>) => update({ notify: { ...notify, ...patch } });
  const setSounds = (patch: Partial<typeof sounds>) => update({ sounds: { ...sounds, ...patch } });
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="text-xs text-muted">When a new incoming trade whisper arrives:</p>
      <Checkbox
        label="Play a sound"
        checked={notify.sound}
        onChange={(e) => setNotify({ sound: e.target.checked })}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-6">
        <SoundPicker
          label="Sound for a new trade"
          value={sounds.newTrade}
          volume={notify.volume}
          disabled={!notify.sound}
          onChange={(newTrade) => setSounds({ newTrade })}
        />
        <div className="flex items-center gap-2">
          <span className="text-muted">Volume</span>
          <Slider
            min={0}
            max={1}
            step={0.05}
            value={notify.volume}
            disabled={!notify.sound}
            aria-label="Volume"
            onChange={(e) => setNotify({ volume: Number(e.target.value) })}
            className="w-40"
          />
        </div>
      </div>
      <Checkbox
        label="Flash the taskbar button"
        checked={notify.flash}
        onChange={(e) => setNotify({ flash: e.target.checked })}
      />
      <TemplateSettings />
    </div>
  );
}
