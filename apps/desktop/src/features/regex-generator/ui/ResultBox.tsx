import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { writeClipboard } from '@/core/input';
import { errorMessage } from '@/core/ipc';
import { Button, cn } from '@/shared/ui';
import type { QueryResult } from '../query';

/** Copies `text` and reports the outcome; `copied` resets after a moment. */
export function useCopy(): {
  copy: (text: string) => void;
  copied: boolean;
  error: string | null;
} {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (text: string) => {
    setError(null);
    writeClipboard(text)
      .then(() => setCopied(true))
      .catch((e: unknown) => {
        console.error('copy failed', e);
        setError(errorMessage(e));
      });
  };
  return { copy, copied, error };
}

export function ResultBox({
  result,
  unmatched,
}: {
  result: QueryResult;
  /** Display names of `result.unmatched`. */
  unmatched: string[];
}) {
  const { copy, copied, error } = useCopy();
  const over = !result.fits;
  return (
    <section
      aria-label="Search string"
      className="shrink-0 rounded-lg border border-border bg-panel p-3"
    >
      <div className="flex items-start gap-3">
        <pre className="max-h-16 min-h-9 flex-1 overflow-y-auto rounded bg-bg p-2 font-mono text-sm break-all whitespace-pre-wrap">
          {result.query || <span className="text-muted">(select something below)</span>}
        </pre>
        <span
          data-testid="length-meter"
          title="Characters used / in-game limit"
          className={cn(
            'mt-2 font-mono text-xs',
            over ? 'font-semibold text-danger' : 'text-muted',
          )}
        >
          {result.length} / {result.max}
        </span>
        <Button variant="primary" disabled={!result.query} onClick={() => copy(result.query)}>
          {copied ? <Check size={14} className="motion-safe:animate-pop" /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs empty:hidden">
        {over && <span className="mt-2 text-danger">Too long for the in-game search box.</span>}
        {result.error && <span className="mt-2 text-danger">{result.error}</span>}
        {error && <span className="mt-2 text-danger">Copy failed: {error}</span>}
      </div>
      {unmatched.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          Not in the string (no text unique to them): {unmatched.join(', ')}
        </p>
      )}
    </section>
  );
}
