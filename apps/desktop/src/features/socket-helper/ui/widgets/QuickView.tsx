// Overlay widget: best socket-colouring method for the hovered item. Reads the store by name.
import type { MethodResult, SocketColors } from '@uberexile/domain/sockets';
import { Loader2, X } from 'lucide-react';
import { dispatch, useSynced } from '@/core/sync';
import { QUICK_STORE, type QuickState } from '../../state';

const cost = (r: MethodResult) =>
  Number.isFinite(r.expectedCost)
    ? `${Math.round(r.expectedCost).toLocaleString('en-US')} chrom`
    : '–';

function Wanted({ desired }: { desired: SocketColors }) {
  const parts: [number, string, string][] = [
    [desired.red, 'R', 'text-socket-r'],
    [desired.green, 'G', 'text-socket-g'],
    [desired.blue, 'B', 'text-socket-b'],
  ];
  return (
    <span className="font-mono">
      {parts
        .filter(([n]) => n > 0)
        .map(([n, c, tone]) => (
          <span key={c} className={tone}>
            {n}
            {c}{' '}
          </span>
        ))}
    </span>
  );
}

export function QuickView() {
  const view = useSynced<QuickState, QuickState['view']>(QUICK_STORE, (s) => s.view);
  if (!view) return null;
  const { status, title, best, runnerUp, desired, socketCount, message } = view;
  return (
    <div className="animate-pop w-60 rounded-lg border border-border bg-bg/90 p-2.5 text-sm shadow-lg">
      <header className="flex items-start gap-2">
        <p className="min-w-0 flex-1 truncate font-medium text-accent">{title}</p>
        <button
          type="button"
          className="rounded p-0.5 text-muted hover:text-danger"
          aria-label="Close (Esc)"
          onClick={() => dispatch(QUICK_STORE, 'close', undefined)}
        >
          <X className="size-3.5" />
        </button>
      </header>
      {status === 'loading' && (
        <p className="mt-2 flex items-center gap-1.5 text-muted">
          <Loader2 className="size-3.5 animate-spin" /> reading item…
        </p>
      )}
      {status === 'unavailable' && <p className="mt-1.5 text-xs text-muted">{message}</p>}
      {status === 'ready' && best && desired && (
        <div className="mt-1 flex flex-col gap-0.5">
          <p className="text-xs text-muted">
            Want <Wanted desired={desired} /> on {socketCount} sockets
          </p>
          <p>
            <span className="font-medium">{best.label}</span>
            <span className="float-right font-mono text-chaos">{cost(best)}</span>
          </p>
          {runnerUp && (
            <p className="text-xs text-muted">
              next: {runnerUp.label}
              <span className="float-right font-mono">{cost(runnerUp)}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
