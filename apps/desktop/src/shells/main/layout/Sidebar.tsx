import { Bug, Settings } from 'lucide-react';
import { useEffect } from 'react';
import {
  FEATURE_GROUPS,
  type FeatureDefinition,
  type FeatureGroup,
  supportsGame,
} from '@/core/feature';
import { BUILTIN_PAGES, START_PAGE, useNav } from '@/core/nav';
import { useSettings } from '@/core/settings';
import { Badge, NavItem } from '@/shared/ui';
import { useAppInfo } from '../bootstrap/app-info';
import { FEATURES, findFeature } from '../registry';
import { updateBadge, useUpdater } from '../update/updater';
import { GameProcessButton } from './GameProcessButton';
import { GameSwitcher } from './GameSwitcher';
import { RequestIndicator } from './RequestIndicator';

const GROUP_LABEL: Record<FeatureGroup, string> = {
  'in-game': 'In game',
  crafting: 'Crafting',
  setup: 'Setup',
};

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

/** Live count pill (e.g. open trades); nothing at 0. */
function NavCount({ use }: { use: () => number }) {
  const n = use();
  if (n <= 0) return null;
  return (
    <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs font-semibold text-bg tabular-nums">
      {n}
    </span>
  );
}

function FeatureRow({ f, active }: { f: FeatureDefinition; active: boolean }) {
  const go = useNav((s) => s.go);
  return (
    <NavItem
      active={active}
      onClick={() => go(f.id)}
      icon={<f.icon size={16} />}
      label={f.title}
      badge={f.useNavCount ? <NavCount use={f.useNavCount} /> : undefined}
    />
  );
}

export function Sidebar() {
  const { page, go } = useNav();
  const game = useSettings((s) => s.settings.game);
  const info = useAppInfo((s) => s.info);
  const update = useUpdater(updateBadge);
  const visible = FEATURES.filter((f) => supportsGame(f, game));

  // Tools the game doesn't support are hidden, so their open page goes back to the start.
  useEffect(() => {
    const open = findFeature(page);
    if (open && !supportsGame(open, game)) go(START_PAGE);
  }, [page, game, go]);

  return (
    <nav className="flex w-60 shrink-0 flex-col gap-1 border-r border-border bg-panel p-3">
      <div className="mb-2">
        <GameSwitcher />
      </div>
      {FEATURE_GROUPS.map((group) => {
        const items = visible.filter((f) => (f.group ?? 'setup') === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="flex flex-col gap-0.5">
            <p className="px-3 pt-3 pb-1 text-[10px] font-semibold tracking-widest text-muted uppercase">
              {GROUP_LABEL[group]}
            </p>
            {items.map((f) => (
              <FeatureRow key={f.id} f={f} active={page === f.id} />
            ))}
          </div>
        );
      })}
      <div className="mt-auto flex flex-col gap-0.5 border-t border-border pt-2">
        <RequestIndicator />
        <GameProcessButton />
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
          badge={
            update ? (
              <UpdateBadge pulse={update === 'new'} />
            ) : info ? (
              <span className="text-xs text-muted tabular-nums">
                v{info.version}
                {info.debug && ' · dev'}
              </span>
            ) : undefined
          }
        />
      </div>
    </nav>
  );
}
