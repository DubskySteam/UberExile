// Options every image shares, in a bar under the preview: size, theme and what the image may name.
import type { ReactNode } from 'react';
import { THEMES } from '@/core/theme';
import { Checkbox, Segmented, Select } from '@/shared/ui';
import type { ExportSettings, ImageSize } from '../settings';

export const SIZE_LABEL: Record<ImageSize, string> = {
  discord: 'Discord',
  square: 'Square',
  tall: 'Tall',
};

const SIZES = (Object.keys(SIZE_LABEL) as ImageSize[]).map((value) => ({
  value,
  label: SIZE_LABEL[value],
}));

function Label({ children }: { children: ReactNode }) {
  return <span className="text-[11px] tracking-[0.12em] text-muted uppercase">{children}</span>;
}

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
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 text-[13px]">
      <Label>Size</Label>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Segmented
          aria-label="Size"
          options={SIZES}
          value={settings.size}
          onChange={(size) => update({ size })}
        />
        <span className="flex items-center gap-3">
          <Label>Theme</Label>
          <Select
            size="sm"
            aria-label="Theme"
            className="w-36"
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
        </span>
      </div>
      {settings.pick !== 'hotkeys' && (
        <>
          <Label>Show</Label>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <Checkbox
              size="sm"
              label="Other players' names"
              checked={show.otherNames}
              onChange={(e) => setShow({ otherNames: e.currentTarget.checked })}
            />
            <Checkbox
              size="sm"
              label="My character names"
              checked={show.characterNames}
              onChange={(e) => setShow({ characterNames: e.currentTarget.checked })}
            />
            <Checkbox
              size="sm"
              label="League"
              checked={show.league}
              onChange={(e) => setShow({ league: e.currentTarget.checked })}
            />
          </div>
        </>
      )}
    </div>
  );
}
