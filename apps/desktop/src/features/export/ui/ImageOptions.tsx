// Options every export shares: size, theme and what the image may name.
import { THEMES } from '@/core/theme';
import { Select } from '@/shared/ui';
import type { ExportSettings } from '../settings';
import { Choice, Option, SwitchRow } from './controls';

export function ImageOptions({
  settings,
  update,
}: {
  settings: ExportSettings;
  update: (patch: Partial<ExportSettings>) => void;
}) {
  const show = settings.show;
  const setShow = (patch: Partial<typeof show>) => update({ show: { ...show, ...patch } });
  return (
    <>
      <Choice
        label="Size"
        value={settings.size}
        onChange={(size) => update({ size })}
        options={[
          { value: 'discord', label: 'Discord', title: '1200 × 675' },
          { value: 'square', label: 'Square', title: '1080 × 1080' },
          { value: 'tall', label: 'Tall', title: '1080 × 1350' },
        ]}
      />
      <Option label="Theme">
        <Select
          size="sm"
          aria-label="Theme"
          value={settings.theme}
          onChange={(e) => update({ theme: e.currentTarget.value as ExportSettings['theme'] })}
        >
          <option value="app">Same as the app</option>
          {THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </Select>
      </Option>
      {settings.pick !== 'hotkeys' && (
        <Option label="Show on the image">
          <div className="flex flex-col gap-2">
            <SwitchRow
              label="Other players' names"
              checked={show.otherNames}
              onChange={(otherNames) => setShow({ otherNames })}
            />
            <SwitchRow
              label="My character names"
              checked={show.characterNames}
              onChange={(characterNames) => setShow({ characterNames })}
            />
            <SwitchRow
              label="League"
              checked={show.league}
              onChange={(league) => setShow({ league })}
            />
          </div>
        </Option>
      )}
    </>
  );
}
