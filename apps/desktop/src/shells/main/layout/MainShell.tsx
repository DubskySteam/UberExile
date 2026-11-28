import { BUILTIN_PAGES, useNav } from '@/core/nav';
import { EmptyState } from '@/shared/ui';
import { HomePage } from './HomePage';
import { SettingsPage } from './SettingsPage';
import { Sidebar } from './Sidebar';

function ActivePage() {
  const page = useNav((s) => s.page);
  if (page === BUILTIN_PAGES.home) return <HomePage />;
  if (page === BUILTIN_PAGES.settings) return <SettingsPage />;
  return <EmptyState title={`Unknown page "${page}"`} />;
}

export function MainShell() {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      {/* Pages fit without scrolling (page-fit rule); the scroll is a small-window fallback.
          min-w-0 keeps a wide page from pushing <main> past the window, where it would be cut. */}
      <main className="min-w-0 flex-1 overflow-y-auto p-6">
        <ActivePage />
      </main>
    </div>
  );
}
