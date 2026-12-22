// Settings → Data: how much UberExile stores on this PC, by kind, with a way to the folder.
import { FolderOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatBytes,
  openDataFolder,
  type StorageRow,
  storageRows,
  storageUsage,
  totalBytes,
  useLeagueData,
} from '@/core/data/main';
import { errorMessage } from '@/core/ipc';
import { Button, Card } from '@/shared/ui';

/** Reads the sizes when shown and again whenever `refresh` changes. */
function useStorageRows(refresh: number): { rows: StorageRow[] | null; error: string | null } {
  const sources = useLeagueData((s) => s.sources);
  const [state, setState] = useState<{ rows: StorageRow[] | null; error: string | null }>({
    rows: null,
    error: null,
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `refresh` asks for a new read.
  useEffect(() => {
    let live = true;
    storageUsage()
      .then((entries) => {
        const counts = {
          trades: sources.trades?.total(),
          runs: sources.runs?.total(),
          splits: sources.splits?.total(),
        };
        if (live) setState({ rows: storageRows(entries, counts), error: null });
      })
      .catch((e: unknown) => {
        console.error('data: reading sizes failed', e);
        if (live) setState({ rows: null, error: errorMessage(e) });
      });
    return () => {
      live = false;
    };
  }, [sources, refresh]);
  return state;
}

export function StorageCard({ refresh }: { refresh: number }) {
  const { rows, error } = useStorageRows(refresh);
  const [problem, setProblem] = useState<string | null>(null);
  const open = (row: StorageRow) => {
    setProblem(null);
    openDataFolder(row.location).catch((e: unknown) => {
      console.error('data: opening a folder failed', e);
      setProblem(`Opening the folder didn't work: ${errorMessage(e)}`);
    });
  };
  return (
    <Card
      title="Storage"
      actions={
        rows && (
          <span className="text-sm">
            <span className="text-muted">In total </span>
            <span className="font-semibold text-accent">{formatBytes(totalBytes(rows))}</span>
          </span>
        )
      }
    >
      {error && <p className="text-sm text-danger">Reading the sizes didn't work: {error}</p>}
      {!rows && !error && <p className="text-sm text-muted">Reading sizes…</p>}
      {rows && (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-1">
              <div className="flex min-w-0 flex-1 items-baseline gap-2" title={r.hint}>
                <span className="shrink-0 text-sm font-medium">{r.title}</span>
                <span className="truncate text-xs text-muted">{r.hint}</span>
              </div>
              {r.count && <span className="shrink-0 text-xs text-muted">{r.count}</span>}
              <span className="w-20 shrink-0 text-right font-mono text-sm tabular-nums">
                {formatBytes(r.bytes)}
              </span>
              <Button
                className="shrink-0 px-1.5 py-1"
                title={`Open the folder of ${r.title.toLowerCase()}`}
                aria-label={`Open the folder of ${r.title.toLowerCase()}`}
                onClick={() => open(r)}
              >
                <FolderOpen size={15} />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {problem && <p className="mt-2 text-sm text-danger">{problem}</p>}
    </Card>
  );
}
