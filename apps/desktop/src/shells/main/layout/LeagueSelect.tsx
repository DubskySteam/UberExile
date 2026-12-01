import type { GameId } from '@uberexile/domain';
import { refreshLeagues, setLeague, useLeague, useLeagues } from '@/core/game/main';
import { useSettings } from '@/core/settings';
import { Button, cn } from '@/shared/ui';

const AUTO = '';

/** Trade league picker for `game`. `compact` = sidebar header variant. */
export function LeagueSelect({ game, compact }: { game: GameId; compact?: boolean }) {
  const selected = useSettings((s) => s.settings.leagues[game]);
  const effective = useLeague(game);
  const list = useLeagues((s) => s.lists[game]);
  const loading = useLeagues((s) => s.loading[game] ?? false);
  const error = useLeagues((s) => s.errors[game]);
  const ids = list?.leagues.map((l) => l.id) ?? [];
  // A chosen league that is not in the list (ended, or offline without a cache) stays visible.
  const options = selected && !ids.includes(selected) ? [...ids, selected] : ids;

  const select = (
    <select
      aria-label="Trade league"
      title={error ? `League list: ${error}` : undefined}
      className={cn(
        'rounded-md border border-border bg-bg outline-none focus:border-accent',
        compact ? 'w-full px-1.5 py-0.5 text-xs text-muted' : 'px-3 py-1.5 text-sm',
      )}
      value={selected ?? AUTO}
      onChange={(e) => void setLeague(game, e.target.value || null)}
    >
      <option value={AUTO}>Auto ({effective})</option>
      {options.map((id) => (
        <option key={id} value={id}>
          {id}
        </option>
      ))}
    </select>
  );
  if (compact) return select;

  const fetched = list ? new Date(list.fetchedAt).toLocaleString() : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {select}
        <Button disabled={loading} onClick={() => void refreshLeagues(game, true)}>
          {loading ? 'Refreshing…' : 'Refresh list'}
        </Button>
      </div>
      <p className={cn('text-xs', error ? 'text-danger' : 'text-muted')}>
        {error ? `Could not load leagues: ${error}. ` : null}
        {fetched ? `List from ${fetched}.` : 'No league list yet.'} Auto picks the current softcore
        league, else Standard.
      </p>
    </div>
  );
}
