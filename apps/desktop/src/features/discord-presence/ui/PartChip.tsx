// One part of a presence line: a drag handle, its place, its name, ‹ › to move it and × to take
// it off; or, among the parts not shown, a dashed chip to drag onto a line.
import type { PresencePart } from '@uberexile/domain/presence';
import { ChevronLeft, ChevronRight, GripVertical, X } from 'lucide-react';
import type { DragEvent, ReactNode } from 'react';
import { cn } from '@/shared/ui';

/** The data type a dragged part travels as. */
export const PART_MIME = 'text/plain';

export const PART_INFO: Record<PresencePart, { label: string; title?: string }> = {
  zone: { label: 'Zone' },
  areaLevel: { label: 'Area level', title: 'Not in towns and hideouts' },
  characterName: { label: 'Character name', title: 'Anyone who sees your profile sees it' },
  class: { label: 'Class' },
  level: { label: 'Level' },
  league: { label: 'League' },
  deaths: { label: 'Deaths', title: 'Deaths this session' },
  campaign: {
    label: 'Campaign run',
    title: 'The act and the gap to your best run, from Campaign Splits',
  },
};

/** Drag handlers that send the part and say when the drag ends; none while `onDrag` is null. */
export function dragPart(part: PresencePart, onDrag: ((part: PresencePart | null) => void) | null) {
  if (!onDrag) return {};
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(PART_MIME, part);
      e.dataTransfer.effectAllowed = 'move';
      onDrag(part);
    },
    onDragEnd: () => onDrag(null),
  };
}

function Arrow({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-5 place-items-center rounded border border-border text-soft hover:border-accent/60 hover:text-text disabled:border-transparent disabled:text-muted/40"
    >
      {children}
    </button>
  );
}

export function PartChip({
  part,
  place,
  first,
  last,
  onMove,
  onRemove,
  onDrag,
  onDropHere,
}: {
  part: PresencePart;
  place: number;
  first: boolean;
  last: boolean;
  onMove(step: -1 | 1): void;
  onRemove(): void;
  /** Null while the lines can't be changed. */
  onDrag: ((part: PresencePart | null) => void) | null;
  /** A part dropped on this chip; `after` when on its right half. */
  onDropHere(e: DragEvent, after: boolean): void;
}) {
  const { label, title } = PART_INFO[part];
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: drag and drop is the mouse way; the ‹ › buttons and + Add are the keyboard way.
    <span
      {...dragPart(part, onDrag)}
      title={title}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        onDropHere(e, e.clientX > r.left + r.width / 2);
      }}
      className="inline-flex h-8 cursor-grab items-center gap-1.5 rounded-md border border-border bg-panel-2 pr-1 pl-1 text-[13px] text-text active:cursor-grabbing"
    >
      <GripVertical className="size-3.5 text-muted" aria-hidden />
      <span className="grid size-4 place-items-center rounded-[3px] bg-accent text-[10px] font-semibold text-bg">
        {place}
      </span>
      <span className="pr-1">{label}</span>
      <Arrow label={`Move ${label} left`} disabled={first} onClick={() => onMove(-1)}>
        <ChevronLeft className="size-3.5" aria-hidden />
      </Arrow>
      <Arrow label={`Move ${label} right`} disabled={last} onClick={() => onMove(1)}>
        <ChevronRight className="size-3.5" aria-hidden />
      </Arrow>
      <button
        type="button"
        aria-label={`Take ${label} off the line`}
        title="Take it off the line"
        onClick={onRemove}
        className="grid size-5 place-items-center rounded text-muted hover:text-text"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </span>
  );
}

/** A part not shown, to drag onto a line. */
export function PoolChip({
  part,
  onDrag,
}: {
  part: PresencePart;
  onDrag: ((part: PresencePart | null) => void) | null;
}) {
  const { label, title } = PART_INFO[part];
  return (
    <span
      {...dragPart(part, onDrag)}
      title={title}
      className={cn(
        'inline-flex h-7 cursor-grab items-center gap-1 rounded-md border border-dashed border-border px-2 text-[13px] text-soft',
        'hover:border-accent/60 hover:text-text active:cursor-grabbing',
      )}
    >
      <GripVertical className="size-3.5 text-muted" aria-hidden />
      {label}
    </span>
  );
}
