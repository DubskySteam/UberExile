// One line under the header: where the player is and for how long, and who they are.
import type { GameId } from '@uberexile/domain';
import type { SessionState } from '@uberexile/domain/session';
import { displayedCharacter, lastCharacterStore } from '@/core/session/main';
import { formatAgo, formatDuration } from '@/shared/lib/time';
import { Badge } from '@/shared/ui';
import { AREA_KIND_LABEL } from '../format';

interface Props {
  session: SessionState;
  game: GameId;
  now: number;
}

export function ZoneStrip({ session, game, now }: Props) {
  const stored = lastCharacterStore.useStore((s) => s.value);
  const shown = displayedCharacter(session, stored, game);
  const c = shown?.character;
  const z = session.zone;
  const kind = z ? AREA_KIND_LABEL[z.kind] : null;
  return (
    <section className="flex shrink-0 items-center gap-3 rounded-lg border border-accent/30 bg-linear-to-r from-accent/10 to-panel px-4 py-3">
      <span aria-hidden="true" className="size-2 shrink-0 rotate-45 bg-accent" />
      {z ? (
        <>
          <span className="truncate font-semibold text-lg">{z.name}</span>
          {kind && <Badge tone="accent">{kind}</Badge>}
          <span className="shrink-0 text-muted text-sm">
            {z.areaLevel !== null && <>area level {z.areaLevel} · </>}
            in zone{' '}
            <span className="font-mono text-accent">{formatDuration(now - z.enteredAt)}</span>
          </span>
        </>
      ) : (
        <span className="text-muted">No zone change yet</span>
      )}
      <span className="ml-auto min-w-0 truncate text-sm">
        {c ? (
          <>
            <span className="font-semibold">{c.name}</span>
            {c.characterClass && <span className="text-muted"> · {c.characterClass}</span>}
            {c.level !== null && <span className="text-accent"> · Lv {c.level}</span>}
            {shown?.seenAt != null && (
              <span
                className="text-muted"
                title="From an earlier session; updates on the next level-up"
              >
                {' '}
                · seen {formatAgo(now - shown.seenAt)}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted">Character not seen yet</span>
        )}
      </span>
    </section>
  );
}
