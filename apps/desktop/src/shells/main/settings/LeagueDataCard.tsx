// Settings → Data: stored runs and trades per league, and deleting the older leagues' data.
// Only the selected league and the last one before it matter; the selected one can't be deleted.
import type { GameId } from '@uberexile/domain';
import { keptLeagues, mergeLeagueCounts } from '@uberexile/domain/session';
import { useMemo, useState } from 'react';
import { useLeagueData } from '@/core/data/main';
import { useLeague } from '@/core/game/main';
import { useSettings } from '@/core/settings';
import { Badge, Button, Card, Checkbox, Segmented } from '@/shared/ui';
import { deleteSummary, leagueName, leagueRows } from './league-data';

const GAMES: { value: GameId; label: string }[] = [
  { value: 'poe1', label: 'PoE 1' },
  { value: 'poe2', label: 'PoE 2' },
];

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export function LeagueDataCard({ onDeleted }: { onDeleted: () => void }) {
  const appGame = useSettings((s) => s.settings.game);
  const [game, setGame] = useState<GameId>(appGame);
  const current = useLeague(game);
  const sources = useLeagueData((s) => s.sources);
  const [version, setVersion] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `version` re-reads after a delete.
  const rows = useMemo(
    () =>
      leagueRows(
        mergeLeagueCounts({
          runs: sources.runs?.leagues(game) ?? [],
          trades: sources.trades?.leagues(game) ?? [],
          splits: sources.splits?.leagues(game) ?? [],
        }),
        current,
      ),
    [sources, game, current, version],
  );
  const kept = keptLeagues(current, rows);
  const chosen = rows.filter((r) => picked.has(r.league) && r.league !== current);

  const switchGame = (g: GameId) => {
    setGame(g);
    setPicked(new Set());
    setConfirming(false);
  };
  const toggle = (league: string, on: boolean) => {
    const next = new Set(picked);
    if (on) next.add(league);
    else next.delete(league);
    setPicked(next);
    setConfirming(false);
  };
  const remove = () => {
    const leagues = chosen.map((r) => r.league);
    sources.runs?.drop(game, leagues);
    sources.trades?.drop(game, leagues);
    sources.splits?.drop(game, leagues);
    setPicked(new Set());
    setConfirming(false);
    setVersion((v) => v + 1);
    onDeleted();
  };

  return (
    <Card
      title="Data per league"
      actions={<Segmented aria-label="Game" options={GAMES} value={game} onChange={switchGame} />}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted">No runs or trades stored for this game yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.league} className="flex items-center gap-3 py-2 text-sm">
              <Checkbox
                aria-label={`Select ${leagueName(r.league)}`}
                checked={picked.has(r.league) && r.league !== current}
                disabled={r.league === current}
                onChange={(e) => toggle(r.league, e.currentTarget.checked)}
              />
              <span className="min-w-0 flex-1 truncate font-medium">{leagueName(r.league)}</span>
              {r.league === current && <Badge tone="accent">Current</Badge>}
              {r.league !== current && kept.includes(r.league) && <Badge>Last league</Badge>}
              <span className="w-20 shrink-0 text-right text-muted">{r.runsLabel}</span>
              <span className="w-32 shrink-0 text-right text-muted">{r.campaignLabel}</span>
              <span className="w-24 shrink-0 text-right text-muted">{r.tradesLabel}</span>
              <span className="w-28 shrink-0 text-right text-xs text-muted">
                {r.lastAt > 0 ? DATE.format(r.lastAt) : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          disabled={rows.every((r) => kept.includes(r.league))}
          onClick={() => {
            setPicked(new Set(rows.map((r) => r.league).filter((l) => !kept.includes(l))));
            setConfirming(false);
          }}
        >
          Select older leagues
        </Button>
        {!confirming ? (
          <Button
            variant="danger"
            disabled={chosen.length === 0}
            onClick={() => setConfirming(true)}
          >
            Delete…
          </Button>
        ) : (
          <>
            <span className="text-sm">{deleteSummary(chosen)}</span>
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
            <Button onClick={() => setConfirming(false)}>Cancel</Button>
          </>
        )}
      </div>
    </Card>
  );
}
