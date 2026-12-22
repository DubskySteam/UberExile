// Settings: the categories as tabs in the page header, the chosen one below (scrolls on its
// own). Features with a SettingsPanel get their own category, in registry order.

import { SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { commands } from '@/core/ipc';
import { BUILTIN_PAGES, SETTINGS_SECTIONS, useNav } from '@/core/nav';
import { Badge, HeaderTabs, PageHeader } from '@/shared/ui';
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
  const tabs = CATEGORIES.map((c) => ({
    value: c.id,
    label:
      c.id === SETTINGS_SECTIONS.updates && updateReady ? (
        <span className="flex items-center gap-1.5">
          {c.label} <Badge>update</Badge>
        </span>
      ) : (
        c.label
      ),
  }));

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <PageHeader icon={SlidersHorizontal} title="Settings">
        <HeaderTabs
          aria-label="Settings categories"
          value={active.id}
          onChange={(id) => go(BUILTIN_PAGES.settings, id)}
          tabs={tabs}
        />
      </PageHeader>
      {/* Keyed so unsaved text fields reset when switching categories. */}
      <div
        key={active.id}
        role="tabpanel"
        aria-label={active.label}
        className="@container min-h-0 min-w-0 flex-1 overflow-y-auto"
      >
        {active.id === SETTINGS_SECTIONS.general ? (
          <GeneralSection />
        ) : (
          // Two card columns when wide; a lone card spans both.
          <div className="grid items-start gap-4 @4xl:grid-cols-2 [&>*:only-child]:col-span-full">
            {active.kind === 'builtin' ? BUILTIN[active.id]() : <active.Panel />}
          </div>
        )}
      </div>
    </div>
  );
}
