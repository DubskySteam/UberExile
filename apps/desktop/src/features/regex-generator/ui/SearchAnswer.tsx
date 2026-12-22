// The answer card: the search's name (the saved search it equals, else unsaved), characters used
// of the box's limit, the string coloured by what it avoids and wants, the counts, Copy and one
// insight.
import { searchSegments } from '@uberexile/domain/regex';
import { Check, Copy, X } from 'lucide-react';
import { AnswerCard, Button, cn, Insight } from '@/shared/ui';
import type { QueryResult } from '../query';
import { useCopy } from './use-copy';

const SEGMENT_TONE = { mark: 'text-muted', exclude: 'text-danger', include: 'text-success' };

export function SearchAnswer({
  name,
  result,
  counts,
  insight,
  empty = 'Nothing picked yet.',
}: {
  name: string;
  /** Shown in the well while the string is empty. */
  empty?: string;
  result: QueryResult;
  /** Maps: how many mods the string avoids and wants. */
  counts?: { avoid: number; want: number };
  insight?: string | null;
}) {
  const { copy, copied, error } = useCopy();
  const over = !result.fits;
  return (
    <AnswerCard
      aria-label="Your search"
      className="flex shrink-0 flex-col gap-2.5"
      title={name}
      actions={
        <span
          data-testid="length-meter"
          title="Characters used / in-game limit"
          className="font-mono text-xs text-muted"
        >
          <b className={over ? 'text-danger' : 'text-text'}>{result.length}</b> / {result.max}
        </span>
      }
    >
      <pre className="max-h-[4.6rem] min-h-11 overflow-y-auto rounded-[7px] border border-border bg-bg px-3 py-2.5 font-mono text-[15px] break-all whitespace-pre-wrap">
        {result.query ? (
          searchSegments(result.query).map((s, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: segments are positional
            <span key={i} className={SEGMENT_TONE[s.kind]}>
              {s.text}
            </span>
          ))
        ) : (
          <span className="text-muted">{empty}</span>
        )}
      </pre>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {counts && counts.avoid + counts.want > 0 && (
          <>
            <span className="flex items-center gap-1">
              <X className="size-3.5 text-danger" strokeWidth={3} aria-hidden="true" /> avoid{' '}
              {counts.avoid} {counts.avoid === 1 ? 'mod' : 'mods'}
            </span>
            <span className="flex items-center gap-1">
              <Check className="size-3.5 text-success" strokeWidth={3} aria-hidden="true" /> want{' '}
              {counts.want}
            </span>
          </>
        )}
        {over && <span className="text-danger">Too long for the in-game search box.</span>}
        {result.error && <span className="text-danger">{result.error}</span>}
        {error && <span className="text-danger">Copy failed: {error}</span>}
        <Button
          variant="primary"
          disabled={!result.query}
          onClick={() => copy(result.query)}
          className={cn('ml-auto h-10 px-[22px] text-sm font-semibold')}
        >
          {copied ? <Check size={15} className="motion-safe:animate-pop" /> : <Copy size={15} />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      {insight && <Insight>{insight}</Insight>}
    </AnswerCard>
  );
}
