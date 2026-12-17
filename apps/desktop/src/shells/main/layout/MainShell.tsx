import { QueryClientProvider } from '@tanstack/react-query';
import { supportsGame, useFeatureFailures } from '@/core/feature';
import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { queryClient } from '@/core/net/main';
import { useSettings } from '@/core/settings';
import { EmptyState } from '@/shared/ui';
import { DevPanel } from '../dev/DevPanel';
import { OverflowBadge } from '../dev/OverflowBadge';
import { NoticeCard } from '../notices/NoticeCard';
import { QuickStart } from '../quick-start/QuickStart';
import { findFeature } from '../registry';
import { SettingsPage } from '../settings/SettingsPage';
import { UpdatePrompt } from '../update/UpdatePrompt';
import { PageBoundary } from './PageError';
import { Sidebar } from './Sidebar';
import { TitleBar } from './titlebar/TitleBar';

function FeaturePage({ id }: { id: string }) {
  const game = useSettings((s) => s.settings.game);
  const failure = useFeatureFailures((s) => s[id]);
  const feature = findFeature(id);
  if (!feature) return <EmptyState title={`Unknown page "${id}"`} />;
  const { Page } = feature;
  return (
    <div className="flex h-full flex-col gap-4">
      <header className="flex shrink-0 items-center gap-3">
        <feature.icon className="text-accent" size={22} />
        <h1 className="font-title text-xl font-semibold">{feature.title}</h1>
        {import.meta.env.DEV && <OverflowBadge />}
        {feature.HeaderActions && supportsGame(feature, game) && failure === undefined && (
          <div className="flex min-w-0 flex-1 items-center gap-3 pl-2">
            <feature.HeaderActions />
          </div>
        )}
      </header>
      {!supportsGame(feature, game) ? (
        <EmptyState title="Not available for the selected game">
          Switch the game in Settings to use this feature.
        </EmptyState>
      ) : failure !== undefined ? (
        <EmptyState title={`${feature.title} failed to start`}>
          {failure} Restarting the app or switching the game tries again.
        </EmptyState>
      ) : Page ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* The header stays when only the page body breaks. */}
          <PageBoundary page={id}>
            <Page />
          </PageBoundary>
        </div>
      ) : (
        <EmptyState title="This feature has no page" />
      )}
    </div>
  );
}

function ActivePage() {
  const page = useNav((s) => s.page);
  if (page === BUILTIN_PAGES.settings) return <SettingsPage />;
  if (page === BUILTIN_PAGES.dev && import.meta.env.DEV) return <DevPanel />;
  return <FeaturePage id={page} />;
}

/** Whatever breaks on a page (its header, Settings) stays in the content area. */
function GuardedPage() {
  const page = useNav((s) => s.page);
  const title = page === BUILTIN_PAGES.settings ? 'Settings' : (findFeature(page)?.title ?? page);
  return (
    <PageBoundary page={page} title={title}>
      <ActivePage />
    </PageBoundary>
  );
}

export function MainShell() {
  const quickStart = useSettings((s) => !s.settings.quickStart.done);
  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex h-screen flex-col overflow-hidden">
        <TitleBar />
        <div className="flex min-h-0 flex-1">
          {quickStart ? (
            <QuickStart />
          ) : (
            <>
              <Sidebar />
              {/* Pages fit without scrolling (page-fit rule); the scroll is a small-window fallback.
              min-w-0 keeps a wide page from pushing <main> past the window, where it would be cut. */}
              <main className="min-w-0 flex-1 overflow-y-auto p-6">
                <GuardedPage />
              </main>
            </>
          )}
          {/* Corner cards: notices about this update, then the next update. Both can be up. */}
          <div className="pointer-events-none fixed right-5 bottom-5 z-50 flex w-80 flex-col gap-3 *:pointer-events-auto">
            <NoticeCard />
            <UpdatePrompt />
          </div>
        </div>
      </div>
    </QueryClientProvider>
  );
}
