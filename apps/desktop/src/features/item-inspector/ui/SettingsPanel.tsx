// Settings → Item Inspector, one card per topic: where results show, the price popup (style,
// what closes it, dragging) and items the user copies in game.
import { type ReactNode, useId } from 'react';
import { useFeatureSettings } from '@/core/settings';
import { Card, Checkbox, Input, Segmented, type SegmentedOption } from '@/shared/ui';
import { type InspectorSettings, inspectorSettingsOwner, type PopupClose } from '../settings';

/** One setting: a small caption, its control, an optional hint. */
function Setting({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-xs font-medium text-muted">{label}</legend>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </fieldset>
  );
}

const CLOSE_OPTIONS: SegmentedOption<PopupClose>[] = [
  {
    value: 'release',
    label: 'When I let go of the hotkey',
    title: 'Hold the hotkey to see the popup; it closes when you let go',
  },
  {
    value: 'click',
    label: 'On a left click',
    title: 'Closes on a left click anywhere but the popup; the click still reaches the game',
  },
  {
    value: 'manual',
    label: 'Only with Esc / ✕',
    title: 'The popup stays, so you can tick mods and search again',
  },
];

function ResultsCard() {
  const [settings, update] = useFeatureSettings(inspectorSettingsOwner);
  return (
    <Card title="Check results">
      <Setting
        label="Show results in"
        hint='"Page only" keeps the game focused; open the Item Inspector page to see the item. "Bring to front" switches to UberExile after each check that found an item.'
      >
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
      </Setting>
    </Card>
  );
}

function PopupCard() {
  const [settings, update] = useFeatureSettings(inspectorSettingsOwner);
  const secondsId = useId();
  return (
    <Card title="Price popup">
      <div className="flex flex-col gap-3 text-sm">
        <Setting
          label="Style of the price hotkey"
          hint='"Price check hovered item (minimal popup)" on the Hotkeys page always opens the minimal popup, so you can have both.'
        >
          <Segmented<InspectorSettings['popupStyle']>
            aria-label="Price popup style"
            value={settings.popupStyle}
            onChange={(popupStyle) => update({ popupStyle })}
            options={[
              { value: 'full', label: 'Full', title: 'Price, listings, item and links' },
              { value: 'minimal', label: 'Minimal', title: 'One price line and the mods' },
            ]}
          />
        </Setting>
        <Setting label="Close the popup" hint="Esc, ✕ and the next check close either popup too.">
          <div className="grid grid-cols-[auto_1fr] items-center justify-items-start gap-x-3 gap-y-1.5">
            <span>Full</span>
            <Segmented<PopupClose>
              aria-label="What closes the full popup"
              value={settings.popupClose}
              onChange={(popupClose) => update({ popupClose })}
              options={CLOSE_OPTIONS}
            />
            <span>Minimal</span>
            <Segmented<PopupClose>
              aria-label="What closes the minimal popup"
              value={settings.popupCloseMinimal}
              onChange={(popupCloseMinimal) => update({ popupCloseMinimal })}
              options={CLOSE_OPTIONS}
            />
          </div>
        </Setting>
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
        <Checkbox
          label="Drag the popup by its header (no edit mode needed)"
          checked={settings.dragPopup}
          onChange={(e) => update({ dragPopup: e.target.checked })}
        />
      </div>
    </Card>
  );
}

function CopiedItemsCard() {
  const [settings, update] = useFeatureSettings(inspectorSettingsOwner);
  return (
    <Card title="Items you copy in game">
      <div className="flex flex-col gap-3 text-sm">
        <Checkbox
          label="Check items I copy myself (Ctrl+C)"
          checked={settings.watchClipboard}
          onChange={(e) => update({ watchClipboard: e.target.checked })}
        />
        <Setting
          label="A copied item"
          hint="Only while the game is focused. Copied text that is not an item is ignored."
        >
          <Segmented<InspectorSettings['watchAction']>
            aria-label="What a copied item does"
            value={settings.watchAction}
            onChange={(watchAction) => update({ watchAction })}
            options={[
              { value: 'inspect', label: 'Show item' },
              { value: 'price', label: 'Show + price' },
            ]}
          />
        </Setting>
      </div>
    </Card>
  );
}

export function InspectorSettingsPanel() {
  return (
    <>
      <ResultsCard />
      <PopupCard />
      <CopiedItemsCard />
    </>
  );
}
