// Settings: category list on the left, the chosen category on the right (scrolls on its
// own). Features with a SettingsPanel get their own category, in registry order.
import { type ReactNode, useEffect, useState } from 'react';
import { commands } from '@/core/ipc';
import { BUILTIN_PAGES, SETTINGS_SECTIONS, useNav } from '@/core/nav';
import { Badge, NavItem } from '@/shared/ui';
import { FEATURES } from '../registry';
import { UpdateCard } from '../update/UpdateCard';
import { updateBadge, useUpdater } from '../update/updater';
import { activeCategory, type BuiltinSection, settingsCategories } from './categories';
import { DataSection } from './DataSection';
import { GameLogSection } from './GameLogSection';
import { GeneralSection } from './GeneralSection';
import { HelpSection } from './HelpSection';
import { NetworkSection } from './NetworkSection';

const CATEGORIES = settingsCategories(FEATURES);

function UpdatesSection() {
  const [version, setVersion] = useState('');
  useEffect(() => {
    void commands.appInfo().then((i) => setVersion(i.version));
  }, []);
  return <UpdateCard version={version} />;
}

const BUILTIN: Record<BuiltinSection, () => ReactNode> = {
  [SETTINGS_SECTIONS.general]: () => <GeneralSection />,
  [SETTINGS_SECTIONS.gameLog]: () => <GameLogSection />,
  [SETTINGS_SECTIONS.network]: () => <NetworkSection />,
  [SETTINGS_SECTIONS.updates]: () => <UpdatesSection />,
  [SETTINGS_SECTIONS.data]: () => <DataSection />,
  [SETTINGS_SECTIONS.help]: () => <HelpSection />,
};

export function SettingsPage() {
  const requested = useNav((s) => s.settingsSection);
  const go = useNav((s) => s.go);
  const updateReady = useUpdater((s) => updateBadge(s) !== null);
  const active = activeCategory(CATEGORIES, requested);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <h1 className="shrink-0 font-title text-xl font-semibold">Settings</h1>
      <div className="flex min-h-0 flex-1 gap-6">
        <nav aria-label="Settings categories" className="flex w-52 shrink-0 flex-col gap-1">
          {CATEGORIES.map((c) => (
            <NavItem
              key={c.id}
              active={c.id === active.id}
              onClick={() => go(BUILTIN_PAGES.settings, c.id)}
              icon={<c.icon size={16} />}
              label={c.label}
              badge={
                c.id === SETTINGS_SECTIONS.updates && updateReady ? (
                  <Badge>update</Badge>
                ) : undefined
              }
            />
          ))}
        </nav>
        {/* Keyed so unsaved text fields reset when switching categories. */}
        {/* Full width: two card columns when wide; a lone card spans both. */}
        <div key={active.id} className="@container min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div className="grid items-start gap-4 @4xl:grid-cols-2 [&>*:only-child]:col-span-full">
            {active.kind === 'builtin' ? BUILTIN[active.id]() : <active.Panel />}
          </div>
        </div>
      </div>
    </div>
  );
}
