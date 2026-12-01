import { GAME_LABEL } from '@uberexile/domain/game';
import { Bug, Settings } from 'lucide-react';
import { supportsGame } from '@/core/feature';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { useSettings } from '@/core/settings';
import { Badge, NavItem } from '@/shared/ui';
import { useAppInfo } from '../bootstrap/app-info';
import { FEATURES } from '../registry';
import { updateBadge, useUpdater } from '../update/updater';
import { GameProcessButton } from './GameProcessButton';
import { LeagueSelect } from './LeagueSelect';
import { RequestIndicator } from './RequestIndicator';

/** A pinging accent dot until the user answers "Later", then just the badge. */
function UpdateBadge({ pulse }: { pulse: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      {pulse && (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full rounded-full bg-accent opacity-75 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-accent" />
        </span>
      )}
      <Badge tone={pulse ? 'accent' : 'neutral'}>update</Badge>
    </span>
  );
}

export function Sidebar() {
  const { page, go } = useNav();
  const game = useSettings((s) => s.settings.game);
  const info = useAppInfo((s) => s.info);
  const update = useUpdater(updateBadge);

  return (
    <nav className="flex w-60 shrink-0 flex-col gap-1 border-r border-border bg-panel p-3">
      <div className="mb-4 px-3 pt-1">
        <p className="text-lg font-semibold tracking-wide text-accent">UberExile</p>
        <p className="text-xs text-muted">{GAME_LABEL[game]}</p>
        <div className="mt-2">
          <LeagueSelect game={game} compact />
        </div>
      </div>
      {FEATURES.map((f) => (
        <NavItem
          key={f.id}
          active={page === f.id}
          disabled={!supportsGame(f, game)}
          onClick={() => go(f.id)}
          icon={<f.icon size={16} />}
          label={f.title}
          badge={f.status !== 'stable' ? <Badge>{f.status}</Badge> : undefined}
        />
      ))}
      <div className="mt-auto flex flex-col gap-1">
        <RequestIndicator />
        <div className="mb-2">
          <GameProcessButton />
        </div>
        {import.meta.env.DEV && (
          <NavItem
            active={page === BUILTIN_PAGES.dev}
            onClick={() => go(BUILTIN_PAGES.dev)}
            icon={<Bug size={16} />}
            label="Dev"
          />
        )}
        <NavItem
          active={page === BUILTIN_PAGES.settings}
          onClick={() => go(BUILTIN_PAGES.settings)}
          icon={<Settings size={16} />}
          label="Settings"
          badge={update ? <UpdateBadge pulse={update === 'new'} /> : undefined}
        />
        {info && (
          <p className="px-3 pt-2 text-xs text-muted">
            v{info.version}
            {info.debug && ' · dev'}
          </p>
        )}
      </div>
    </nav>
  );
}
