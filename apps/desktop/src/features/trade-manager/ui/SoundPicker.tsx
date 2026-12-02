// A sound choice with a play button to hear it first.
import { Play } from 'lucide-react';
import { playSound, SOUND_IDS, SOUND_LABELS, type SoundId } from '@/core/notify';
import { Button, Select } from '@/shared/ui';

export function SoundPicker({
  label,
  value,
  volume,
  disabled,
  onChange,
}: {
  label: string;
  value: SoundId;
  volume: number;
  disabled?: boolean;
  onChange(sound: SoundId): void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Select
        size="sm"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as SoundId)}
        className="w-36"
      >
        {SOUND_IDS.map((id) => (
          <option key={id} value={id}>
            {SOUND_LABELS[id]}
          </option>
        ))}
      </Select>
      <Button
        className="px-2 py-0.5 text-xs"
        disabled={disabled}
        aria-label={`Play ${SOUND_LABELS[value]}`}
        title="Play it"
        onClick={() => playSound(value, volume)}
      >
        <Play className="size-3.5" />
      </Button>
    </div>
  );
}
