// The answer card: where the player is and for how long, the live map against its best and
// average in the chosen period, one insight, who is playing, and this session's numbers. Before
// Client.txt is read it says so, and the character and numbers still show.
import type { GameId } from '@uberexile/domain';
import { averageMapMs, type SessionState } from '@uberexile/domain/session';
import { displayedCharacter, lastCharacterStore } from '@/core/session/main';
import { formatAgo, formatClock } from '@/shared/lib/time';
import { AnswerCard, Button, CardTitle, cn, Insight } from '@/shared/ui';
import { paceInsight, zoneTitle } from '../answer';
import { AREA_KIND_LABEL, capitalize, formatRate, type MapNoun } from '../format';
import type { RunLog } from '../run-log';
import type { TrackerPeriod } from '../tracker';
import { PaceBar } from './PaceBar';

interface Props {
  session: SessionState;
  game: GameId;
  now: number;
  log: RunLog;
  period: TrackerPeriod;
  noun: MapNoun;
  /** Maps per hour this session. */
  perHour: number | null;
  /** Set while Client.txt isn't read: the card asks for it instead of showing a zone. */
  onOpenSettings?: () => void;
}

export function ZoneAnswer(props: Props) {
  const { session, now, log, period, onOpenSettings } = props;
  const z = session.zone;
  const live = log.live;
  return (
    <AnswerCard aria-label="Where you are" className="flex flex-col gap-3">
      <div
        className={cn(
          'grid items-end gap-6.5',
          onOpenSettings
            ? 'grid-cols-[minmax(0,1fr)_auto]'
            : 'grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]',
        )}
      >
        <div className="min-w-0">
          <CardTitle as="div">{onOpenSettings ? 'Game log' : zoneTitle(z?.kind ?? null)}</CardTitle>
          <div
            className="mt-1 truncate font-title text-[28px] leading-[1.15] font-semibold"
            title={z?.name}
          >
            {onOpenSettings ? 'Waiting for Client.txt' : (z?.name ?? 'No zone change yet')}
          </div>
          <div className="truncate text-[13px] text-muted">
            {onOpenSettings
              ? 'The dashboard fills in as soon as the game log is read.'
              : z?.areaLevel != null && `Area level ${z.areaLevel}`}
          </div>
        </div>
        {onOpenSettings ? (
          <Button className="justify-self-end" onClick={onOpenSettings}>
            Open Settings
          </Button>
        ) : (
          z && (
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-[44px] leading-none font-bold text-accent-strong">
                  {formatClock(live ? live.ms : now - z.enteredAt)}
                </span>
                <span className="text-[13px] text-muted">
                  in {AREA_KIND_LABEL[z.kind] ?? 'zone'}
                </span>
              </div>
              {live && <PaceBar liveMs={live.ms} pace={live.pace} />}
            </div>
          )
        )}
      </div>
      <div className="flex min-h-[30px] items-center gap-4">
        {live && (
          <Insight className="min-w-0">
            {paceInsight(live.name, live.ms, live.pace, period)}
          </Insight>
        )}
        <CharacterPill {...props} />
      </div>
      <SessionNumbers {...props} />
    </AnswerCard>
  );
}

function CharacterPill({ session, game, now }: Props) {
  const stored = lastCharacterStore.useStore((s) => s.value);
  const shown = displayedCharacter(session, stored, game);
  const c = shown?.character;
  return (
    <span className="ml-auto flex h-[30px] min-w-0 shrink-0 items-center gap-2 rounded-full border border-border bg-bg/50 px-3 text-[13.5px] whitespace-nowrap">
      <span aria-hidden="true" className="size-[7px] shrink-0 rotate-45 bg-accent" />
      {c ? (
        <>
          <b className="truncate font-semibold">{c.name}</b>
          {c.characterClass && <span className="text-muted">{c.characterClass}</span>}
          {c.level !== null && (
            <span className="font-mono font-semibold text-accent-strong">Lv {c.level}</span>
          )}
          {shown?.seenAt != null && (
            <span
              className="text-muted"
              title="From an earlier session; updates on the next level-up"
            >
              seen {formatAgo(now - shown.seenAt)}
            </span>
          )}
        </>
      ) : (
        <span className="text-muted">Character not seen yet</span>
      )}
    </span>
  );
}

function SessionNumbers({ session, now, noun, perHour }: Props) {
  const avg = averageMapMs(session, now);
  const Many = capitalize(noun.many);
  const stats: [string, string | number][] = [
    [Many, session.maps.length],
    [`${Many} / hour`, formatRate(perHour)],
    ['Average', avg != null ? formatClock(avg) : '–'],
    ['Deaths', session.deaths],
    ['Level-ups', session.levelUps],
  ];
  return (
    <div className="grid grid-cols-5 gap-3.5 border-t border-border pt-3" title="This session">
      {stats.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <div className="truncate text-[11px] tracking-[0.08em] text-muted uppercase">{label}</div>
          <div className="font-mono text-xl leading-[1.3] font-semibold">{value}</div>
        </div>
      ))}
    </div>
  );
}
