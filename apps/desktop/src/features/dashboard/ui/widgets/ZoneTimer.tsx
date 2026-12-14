// Overlay widget: current zone, area level, time in zone + session counters, compact.
// Reads the synced session store by name (never imports the tracker, which is main-window only).
import type { SessionState } from '@uberexile/domain/session';
import { Skull, Timer } from 'lucide-react';
import { SESSION_STORE } from '@/core/session';
import { useSynced } from '@/core/sync';
import { OVERLAY_LAYOUT_STORE, type OverlayLayoutState } from '@/core/widgets';
import { formatDuration } from '@/shared/lib/time';
import { useNow } from '@/shared/lib/use-now';
import { MAP_NOUN } from '../../format';

const gameOf = (s: OverlayLayoutState) => s.game ?? 'poe1';

export function ZoneTimer() {
  const session = useSynced<SessionState>(SESSION_STORE);
  const now = useNow();
  const noun = MAP_NOUN[useSynced(OVERLAY_LAYOUT_STORE, gameOf) ?? 'poe1'];
  const zone = session?.zone;
  if (!session || !zone) {
    return (
      <div className="rounded-md border border-border bg-bg/85 px-2 py-1 text-muted text-xs">
        Waiting for zone…
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-bg/85 px-2 py-1 text-xs shadow-lg">
      <span className="max-w-40 truncate font-medium text-text">{zone.name}</span>
      {zone.areaLevel !== null && <span className="text-muted">lvl {zone.areaLevel}</span>}
      <span className="flex items-center gap-1 font-mono text-accent">
        <Timer className="size-3.5" aria-label="Time in zone" />
        {formatDuration(now - zone.enteredAt)}
      </span>
      {session.maps.length > 0 && (
        <span className="text-muted" title={`${noun.many} this session`}>
          {noun.many} {session.maps.length}
        </span>
      )}
      {session.deaths > 0 && (
        <span className="flex items-center gap-0.5 text-danger" title="Deaths this session">
          <Skull className="size-3.5" aria-label="Deaths" />
          {session.deaths}
        </span>
      )}
    </div>
  );
}
