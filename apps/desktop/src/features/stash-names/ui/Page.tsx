import { lazy, Suspense, useMemo, useState } from 'react';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { Button } from '@/shared/ui';
import { stashNamesOwner } from '../settings';
import { tabNames } from '../theme';
import { StashStrip } from './StashStrip';
import { TabList } from './TabList';
import { ThemePanel } from './ThemePanel';
import { useCopy } from './useCopy';

// Development builds only: release builds drop this import, and the glyph test with it.
const GlyphTest = import.meta.env.DEV
  ? lazy(() => import('./GlyphTest').then((m) => ({ default: m.GlyphTest })))
  : null;

export function StashNamesPage() {
  const game = useSettings((s) => s.settings.game);
  const [s, update] = useFeatureSettings(stashNamesOwner);
  const names = useMemo(() => tabNames(s.tabs, s), [s]);
  // Where "Copy next" is; per visit, not saved.
  const [next, setNext] = useState(0);
  const { copy, copied, error } = useCopy();
  // The numbered glyph test, for checking new glyphs in game during development.
  const [testing, setTesting] = useState(false);

  const copyAt = (i: number) => {
    const name = names[i];
    if (!name) return;
    void copy(name, i).then((ok) => {
      // Copying an earlier row again never moves "Copy next" back.
      if (ok) setNext((n) => Math.min(Math.max(n, i + 1), s.tabs.length));
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <StashStrip names={names} next={next} copied={copied} />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_42%] gap-3">
        {testing && GlyphTest ? (
          <Suspense fallback={null}>
            <GlyphTest game={game} onClose={() => setTesting(false)} />
          </Suspense>
        ) : (
          <TabList
            game={game}
            tabs={s.tabs}
            names={names}
            next={Math.min(next, s.tabs.length)}
            copied={copied}
            error={error}
            onCopy={copyAt}
            onReset={() => setNext(0)}
            onTabsChange={(tabs) => update({ tabs })}
            extraActions={GlyphTest && <Button onClick={() => setTesting(true)}>Glyph test</Button>}
          />
        )}
        <ThemePanel game={game} theme={s} onChange={update} />
      </div>
    </div>
  );
}
