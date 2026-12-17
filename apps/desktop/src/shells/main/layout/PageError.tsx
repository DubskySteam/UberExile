import type { ReactNode } from 'react';
import { reportCrash } from '@/core/diagnostics';
import { Button, EmptyState, ErrorBoundary } from '@/shared/ui';
import { ReportBugButton } from '../help/ReportBugButton';

function PageErrorCard({ error, onReload }: { error: Error; onReload: () => void }) {
  return (
    <EmptyState title="This page hit an error">
      <p>The rest of the app still works. Reloading the page usually helps.</p>
      <p className="mt-2 font-mono text-xs break-all">{error.message}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <Button variant="primary" onClick={onReload}>
          Reload page
        </Button>
        <ReportBugButton />
      </div>
    </EmptyState>
  );
}

/**
 * Keeps a page's render error inside the content area. With `title`, the fallback brings its own
 * page header (for errors that took the header down too).
 */
export function PageBoundary({
  page,
  title,
  children,
}: {
  page: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <ErrorBoundary
      resetKey={page}
      onError={(error, stack) => reportCrash(`page "${page}"`, error, stack)}
      fallback={(error, reset) =>
        title === undefined ? (
          <PageErrorCard error={error} onReload={reset} />
        ) : (
          <div className="flex h-full flex-col gap-4">
            <header className="flex shrink-0 items-center gap-3">
              <h1 className="font-title text-xl font-semibold">{title}</h1>
            </header>
            <PageErrorCard error={error} onReload={reset} />
          </div>
        )
      }
    >
      {children}
    </ErrorBoundary>
  );
}
