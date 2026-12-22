// The answer: the cheapest way to the wanted colours, how it is done, the chromatics it costs on
// average, a bar of what is enough half the time / 9 in 10 / 99 in 100, and one insight.
import type { ChromaticInput, MethodResult } from '@uberexile/domain/sockets';
import { AnswerCard, cn, Insight } from '@/shared/ui';
import { costSpread, formatChance, formatCost, methodHow, socketInsight } from '../answer';
import { coloursText } from '../recent';

const PIECE = ['bg-accent', 'bg-accent/65', 'bg-accent/30', 'bg-panel-2'];

function Spread({ best }: { best: MethodResult }) {
  const spread = costSpread(best);
  if (!spread) return null;
  const tone = (i: number) => PIECE[i === spread.pieces.length - 1 ? 3 : i] ?? PIECE[3];
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">
        {spread.pieces.map((w, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: pieces are positional
          <i key={i} className={cn('block', tone(i))} style={{ width: `${w}%` }} />
        ))}
      </div>
      <ul className="relative mt-1.5 h-8 text-xs leading-tight text-soft">
        {spread.marks.map((m) => (
          <li
            key={m.label}
            className="absolute -translate-x-1/2 text-center whitespace-nowrap"
            style={{ left: `${m.at}%` }}
          >
            <b className="font-mono text-text">{formatCost(m.cost).replace(/\.0$/, '')}</b>
            <br />
            {m.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WayAnswer({
  desired,
  rows,
}: {
  desired: ChromaticInput['desired'] | null;
  rows: readonly MethodResult[];
}) {
  const best = rows[0];
  if (!desired || !best) {
    return (
      <AnswerCard aria-label="Cheapest way" title="Cheapest way" className="shrink-0">
        <p className="text-sm text-muted">Fix the item's numbers on the left.</p>
      </AnswerCard>
    );
  }
  const insight = socketInsight(rows);
  return (
    <AnswerCard
      aria-label="Cheapest way"
      title={`Cheapest way to ${coloursText(desired)}`}
      actions={
        <span className="font-mono text-xs text-muted">{formatChance(best.chance)} per try</span>
      }
      className="flex shrink-0 flex-col gap-3"
    >
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate font-title text-[28px] leading-[1.15] font-semibold">
            {best.label}
          </h2>
          <p className="text-[13px] text-muted">{methodHow(best)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-[44px] leading-none font-bold text-chaos">
            {formatCost(best.expectedCost)}
          </p>
          <p className="mt-1 text-xs text-muted">chromatics expected</p>
        </div>
      </div>
      <Spread best={best} />
      {insight && <Insight>{insight}</Insight>}
    </AnswerCard>
  );
}
