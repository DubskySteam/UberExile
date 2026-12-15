// The zone and session widget as drawn: the zone line on top, the stats underneath, either as one
// row (horizontal) or one stat per row (vertical). Overlay-safe; the Overlays page uses it as the
// preview.
import { cn } from '@/shared/ui';
import type { StatCell, StatTone, WidgetLayout, WidgetView } from '../../session-widget';

const TONE: Record<Exclude<StatTone, null>, string> = {
  danger: 'text-danger',
  success: 'text-success',
  accent: 'text-accent-strong',
};
const tone = (t: StatTone) => (t ? TONE[t] : undefined);

export function SessionWidgetView({ view, layout }: { view: WidgetView; layout: WidgetLayout }) {
  const vertical = layout === 'vertical';
  const rows = vertical && view.sessionTime ? [...view.cells, view.sessionTime] : view.cells;
  const session = vertical ? null : view.sessionTime;
  const top = view.zone !== null || session !== null;
  if (!top && rows.length === 0) return null;
  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden whitespace-nowrap rounded-md border border-border bg-bg/85 text-xs shadow-lg',
        vertical && 'w-48',
      )}
    >
      {top && (
        <div
          className={cn(
            'flex items-baseline gap-2 px-3 py-1',
            vertical ? 'px-2.5' : 'justify-center',
          )}
        >
          <ZoneLine zone={view.zone} vertical={vertical} />
          {session && (
            <span className="flex items-baseline gap-1 border-border border-l pl-2">
              <span className="text-muted">{session.before}</span>
              <span className="font-mono">{session.value}</span>
            </span>
          )}
        </div>
      )}
      {rows.length > 0 && (
        <div
          className={cn(
            'flex bg-panel-2/60 text-[11.5px]',
            top && 'border-border/60 border-t',
            vertical ? 'flex-col px-2.5 py-0.5' : 'items-center justify-center gap-3 px-3 py-1',
          )}
        >
          {rows.map((c) =>
            vertical ? <Row key={c.id} cell={c} /> : <Inline key={c.id} cell={c} />,
          )}
        </div>
      )}
    </div>
  );
}

function ZoneLine({ zone, vertical }: { zone: WidgetView['zone']; vertical: boolean }) {
  if (zone === null) return null;
  if (zone === 'waiting') return <span className="text-muted">Waiting for zone…</span>;
  return (
    <>
      <span className="min-w-0 truncate font-semibold text-[13px] text-text">{zone.name}</span>
      {zone.areaLevel !== null && <span className="text-muted">lvl {zone.areaLevel}</span>}
      <span className={cn('font-mono text-accent', vertical && 'ml-auto')}>{zone.time}</span>
    </>
  );
}

/** Horizontal: "Lv 94", "deaths 1", "7.8 maps/h". */
function Inline({ cell }: { cell: StatCell }) {
  return (
    <span className="flex items-baseline gap-1">
      {cell.before && <span className="text-muted">{cell.before}</span>}
      <span className={cn('font-mono', tone(cell.tone))}>{cell.value}</span>
      {cell.after && <span className="text-muted">{cell.after}</span>}
    </span>
  );
}

/** Vertical: label left, value right. */
function Row({ cell }: { cell: StatCell }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-0.5">
      <span className="text-muted">{cell.label}</span>
      <span className={cn('font-mono', tone(cell.tone))}>{cell.value}</span>
    </div>
  );
}
