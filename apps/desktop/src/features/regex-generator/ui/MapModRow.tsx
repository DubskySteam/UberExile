import { cn } from '@/shared/ui';
import type { ModMark } from '../selection';

const HALF =
  'h-full w-1/2 cursor-pointer bg-linear-to-r from-transparent to-transparent outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset';

/**
 * One map mod. Left half = want (green), right half = avoid (red); a green → red gradient hints
 * which side does what, and the hovered side glows from its edge. Clicking the active side
 * clears the mod.
 */
export function MapModRow({
  label,
  mark,
  onMark,
}: {
  label: string;
  mark: ModMark | null;
  onMark: (mark: ModMark) => void;
}) {
  return (
    <li
      className={cn(
        'relative shrink-0 overflow-hidden rounded border text-sm transition duration-150 has-[button:active]:scale-[0.99]',
        mark === 'want' &&
          'border-success/70 bg-linear-to-r from-success/40 via-success/15 to-success/5',
        mark === 'avoid' &&
          'border-danger/70 bg-linear-to-l from-danger/40 via-danger/15 to-danger/5',
        !mark && 'border-border bg-linear-to-r from-success/15 via-transparent to-danger/15',
      )}
    >
      {/* Click targets: left/right halves under the (click-through) label. */}
      <div className="absolute inset-0 flex">
        <button
          type="button"
          aria-label={`Want: ${label}`}
          aria-pressed={mark === 'want'}
          onClick={() => onMark('want')}
          className={cn(HALF, 'hover:from-success/35')}
        />
        <button
          type="button"
          aria-label={`Avoid: ${label}`}
          aria-pressed={mark === 'avoid'}
          onClick={() => onMark('avoid')}
          className={cn(HALF, 'hover:to-danger/35')}
        />
      </div>
      <p
        className={cn(
          'pointer-events-none relative px-3 py-1.5 text-center',
          mark === 'want' && 'font-medium text-success',
          mark === 'avoid' && 'font-medium text-danger line-through decoration-danger/60',
        )}
      >
        {label}
      </p>
    </li>
  );
}
