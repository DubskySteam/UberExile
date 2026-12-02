// Today's and this play session's trades at a glance: how many, and what they earned.
import { type HistoryEntry, startOfDay, totalsSince } from '@uberexile/domain/whisper-trade';
import { useMemo } from 'react';
import { sessionStore } from '@/core/session/main';
import { Amounts } from './Amounts';

export function HistoryTiles({ entries, now }: { entries: readonly HistoryEntry[]; now: number }) {
  const sessionStart = sessionStore.useStore((s) => s.startedAt);
  const dayStart = startOfDay(now);
  const today = useMemo(() => totalsSince(entries, dayStart), [entries, dayStart]);
  const session = useMemo(() => totalsSince(entries, sessionStart), [entries, sessionStart]);
  return (
    <div className="grid shrink-0 grid-cols-2 gap-2">
      <Tile label="Today" trades={today.trades} earned={today.earned} />
      <Tile label="This session" trades={session.trades} earned={session.earned} />
    </div>
  );
}

function Tile({
  label,
  trades,
  earned,
}: {
  label: string;
  trades: number;
  earned: ReturnType<typeof totalsSince>['earned'];
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-md bg-panel-2 px-3 py-2 @xl:flex-row @xl:items-baseline @xl:gap-3 @xl:py-1.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-lg leading-tight font-semibold tabular-nums @xl:text-base">
        {trades} {trades === 1 ? 'trade' : 'trades'}
      </div>
      <Amounts list={earned} empty="Nothing earned yet" className="text-xs" />
    </div>
  );
}
