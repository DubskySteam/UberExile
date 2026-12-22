// Stash Names page: the names as tabs in the game with "Copy next" on top; the tab texts and the
// theme (marks and letters) below.
import { lazy, Suspense, useLayoutEffect, useMemo } from 'react';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { stashInsight } from '../insight';
import { stashNamesOwner } from '../settings';
import { nextAfterCopy, useStashVisit } from '../store';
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
  const next = Math.min(
    useStashVisit((v) => v.next),
    s.tabs.length,
  );
  const testing = useStashVisit((v) => v.testing);
  const { copy, copied, error } = useCopy();

  // Each visit starts at the first tab, with the tabs (not the glyph test) open.
  useLayoutEffect(() => useStashVisit.setState({ next: 0, testing: false }), []);

  const copyAt = (i: number) => {
    const name = names[i];
    if (!name) return;
    void copy(name, i).then((ok) => {
      // Copying an earlier row again never moves "Copy next" back.
      if (ok) useStashVisit.setState((v) => ({ next: nextAfterCopy(v.next, i, s.tabs.length) }));
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <StashStrip
        names={names}
        next={next}
        insight={stashInsight(game, names, s)}
        error={error}
        onCopyNext={() => copyAt(next)}
      />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-3">
        {testing && GlyphTest ? (
          <Suspense fallback={null}>
            <GlyphTest game={game} onClose={() => useStashVisit.setState({ testing: false })} />
          </Suspense>
        ) : (
          <TabList
            game={game}
            tabs={s.tabs}
            names={names}
            next={next}
            copied={copied}
            onCopy={copyAt}
            onTabsChange={(tabs) => update({ tabs })}
          />
        )}
        <ThemePanel game={game} theme={s} onChange={update} />
      </div>
    </div>
  );
}
