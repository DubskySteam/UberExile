// Settings → Item Inspector: where results show, clipboard watch, popup timeout and style.
import { useId } from 'react';
import { useFeatureSettings } from '@/core/settings';
import { Checkbox, Input, Segmented } from '@/shared/ui';
import { type InspectorSettings, inspectorSettingsOwner } from '../settings';

export function InspectorSettingsPanel() {
  const [settings, update] = useFeatureSettings(inspectorSettingsOwner);
  const secondsId = useId();
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        Show results in
        <Segmented<InspectorSettings['display']>
          aria-label="Where check results show"
          value={settings.display}
          onChange={(display) => update({ display })}
          options={[
            { value: 'overlay', label: 'Overlay popup' },
            { value: 'page', label: 'Page only' },
            {
              value: 'page-focus',
              label: 'Page + bring to front',
              title: 'Takes focus away from the game',
            },
          ]}
        />
      </div>
      <p className="text-xs text-muted">
        "Page only" keeps the game focused; open the Item Inspector page to see the item. "Bring to
        front" switches to UberExile after each check that found an item (also for items you copy
        yourself when that option is on).
      </p>
      <Checkbox
        label="Check items I copy in game myself (Ctrl+C)"
        checked={settings.watchClipboard}
        onChange={(e) => update({ watchClipboard: e.target.checked })}
      />
      <div className="flex items-center gap-2 pl-6">
        <span className="text-xs text-muted">Copied items:</span>
        <Segmented<InspectorSettings['watchAction']>
          aria-label="What a copied item does"
          value={settings.watchAction}
          onChange={(watchAction) => update({ watchAction })}
          options={[
            { value: 'inspect', label: 'Show item' },
            { value: 'price', label: 'Show + price' },
          ]}
        />
      </div>
      <p className="pl-6 text-xs text-muted">
        Only while the game is focused. Copied text that is not an item is ignored.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        Close the price popup
        <Segmented<InspectorSettings['popupClose']>
          aria-label="What closes the price popup"
          value={settings.popupClose}
          onChange={(popupClose) => update({ popupClose })}
          options={[
            {
              value: 'release',
              label: 'When I let go of the hotkey',
              title: 'Hold the hotkey to see the popup; it closes when you let go',
            },
            {
              value: 'click',
              label: 'On a left click',
              title:
                'Closes on a left click anywhere but the popup; the click still reaches the game',
            },
            {
              value: 'manual',
              label: 'Only with Esc / ✕',
              title: 'The popup stays, so you can tick mods and search again',
            },
          ]}
        />
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor={secondsId}>Also close it after</label>
        <Input
          id={secondsId}
          type="number"
          size="sm"
          width="w-16"
          min={0}
          max={120}
          value={settings.popupSeconds}
          onChange={(e) => {
            const n = Math.round(Number(e.target.value));
            if (Number.isFinite(n) && n >= 0 && n <= 120) update({ popupSeconds: n });
          }}
        />
        seconds (0 = never on its own)
      </div>
      <div className="flex flex-wrap items-center gap-2">
        Price popup
        <Segmented<InspectorSettings['popupStyle']>
          aria-label="Price popup style"
          value={settings.popupStyle}
          onChange={(popupStyle) => update({ popupStyle })}
          options={[
            { value: 'full', label: 'Full', title: 'Price, listings, item and links' },
            { value: 'minimal', label: 'Minimal', title: 'One price line and the mods' },
          ]}
        />
      </div>
      <p className="text-xs text-muted">
        Want both? Bind "Price check hovered item (minimal popup)" on the Hotkeys page: that key
        always opens the minimal popup, the usual price key the style picked here.
      </p>
      <Checkbox
        label="Drag the price popup by its header (no edit mode needed)"
        checked={settings.dragPopup}
        onChange={(e) => update({ dragPopup: e.target.checked })}
      />
    </div>
  );
}
