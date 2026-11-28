import { GAME_LABEL } from '@uberexile/domain/game';
import { House, Settings } from 'lucide-react';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { NavItem } from '@/shared/ui';
import { useAppInfo } from '../bootstrap/app-info';

export function Sidebar() {
  const { page, go } = useNav();
  const info = useAppInfo((s) => s.info);

  return (
    <nav className="flex w-60 shrink-0 flex-col gap-1 border-r border-border bg-panel p-3">
      <div className="mb-4 px-3 pt-1">
        <p className="text-lg font-semibold tracking-wide text-accent">UberExile</p>
        {/* The game setting arrives with core/settings. */}
        <p className="text-xs text-muted">{GAME_LABEL.poe1}</p>
      </div>
      <NavItem
        active={page === BUILTIN_PAGES.home}
        onClick={() => go(BUILTIN_PAGES.home)}
        icon={<House size={16} />}
        label="Home"
      />
      <div className="mt-auto flex flex-col gap-1">
        <NavItem
          active={page === BUILTIN_PAGES.settings}
          onClick={() => go(BUILTIN_PAGES.settings)}
          icon={<Settings size={16} />}
          label="Settings"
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
