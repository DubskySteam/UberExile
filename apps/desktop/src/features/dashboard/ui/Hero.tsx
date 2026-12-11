// Dashboard hero: who, where and for how long, at one glance.
import type { GameId } from '@uberexile/domain';
import type { SessionState } from '@uberexile/domain/session';
import { RotateCcw } from 'lucide-react';
import { displayedCharacter, lastCharacterStore, sessionStore } from '@/core/session/main';
import { formatAgo, formatDuration } from '@/shared/lib/time';
import { Badge, Button } from '@/shared/ui';
import { AREA_KIND_LABEL } from '../format';

interface HeroProps {
  session: SessionState;
  game: GameId;
  now: number;
}

export function Hero({ session, game, now }: HeroProps) {
  const stored = lastCharacterStore.useStore((s) => s.value);
  const shown = displayedCharacter(session, stored, game);
  const c = shown?.character;
  const z = session.zone;
  const kind = z ? AREA_KIND_LABEL[z.kind] : null;
  return (
    <section className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-lg border border-border bg-linear-to-r from-accent/10 via-panel to-panel px-5 py-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">
          {c ? (
            <>
              <span className="font-medium">{c.name}</span>
              {c.characterClass && <span className="text-muted"> · {c.characterClass}</span>}
              {c.level !== null && <span className="text-accent"> · Lv {c.level}</span>}
              {shown?.seenAt != null && (
                <span
                  className="text-muted"
                  title="From an earlier session; updates on the next level-up"
                >
                  {' '}
                  · last seen {formatAgo(now - shown.seenAt)}
                </span>
              )}
            </>
          ) : (
            <span className="text-muted">Character not seen yet</span>
          )}
        </p>
        <p className="mt-1 truncate font-semibold text-2xl @5xl:text-4xl">
          {z ? z.name : <span className="text-muted">No zone change yet</span>}
        </p>
        {z && (
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted text-sm">
            {kind && <Badge>{kind}</Badge>}
            {z.areaLevel !== null && <span>area level {z.areaLevel}</span>}
            <span>
              in zone{' '}
              <span className="font-mono text-text">{formatDuration(now - z.enteredAt)}</span>
            </span>
          </p>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <div className="text-muted text-xs uppercase tracking-wide">Session</div>
          <div className="font-mono text-2xl">{formatDuration(now - session.startedAt)}</div>
        </div>
        <Button
          className="px-2 py-1 text-xs"
          title="Start a new session"
          onClick={() => sessionStore.dispatch('reset', Date.now())}
        >
          <RotateCcw className="size-3.5" /> Reset
        </Button>
      </div>
    </section>
  );
}
