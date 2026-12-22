import { cn } from '@/shared/ui';
import type { ModMark } from '../selection';
import { ModSwitch } from './ModSwitch';

/**
 * One map mod: its text, then the avoid · either · want switch. An avoided or wanted row takes
 * the colour on its left edge, its text and a faint wash from the left.
 */
export function MapModRow({
  label,
  mark,
  onMark,
}: {
  label: string;
  mark: ModMark | null;
  onMark: (mark: ModMark | null) => void;
}) {
  return (
    <li
      className={cn(
        'relative flex h-[31px] shrink-0 items-center gap-3 border-b border-border/60 pr-1.5 pl-3 text-[13px] before:absolute before:top-[7px] before:bottom-[7px] before:left-0 before:w-[3px] before:rounded-sm',
        mark === 'avoid' && 'bg-linear-to-r from-danger/10 to-transparent to-60% before:bg-danger',
        mark === 'want' && 'bg-linear-to-r from-success/10 to-transparent to-60% before:bg-success',
      )}
    >
      <span
        className={cn(
          'min-w-0 flex-1 truncate',
          mark === 'avoid' ? 'text-danger' : mark === 'want' ? 'text-success' : 'text-soft',
        )}
        title={label}
      >
        {label}
      </span>
      <ModSwitch label={label} mark={mark} onMark={onMark} />
    </li>
  );
}
