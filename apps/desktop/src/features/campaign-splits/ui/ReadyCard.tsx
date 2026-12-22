// The answer card before a run: the category the next run counts in, and where its clock starts.
import type { GameId } from '@uberexile/domain';
import type { RunCategory } from '@uberexile/domain/splits';
import { AnswerCard, CardTitle, Insight, Segmented } from '@/shared/ui';
import { formatSplit } from '../format';
import { START_ZONE } from './use-runs';

const LIFE = [
  { value: 'sc', label: 'Softcore' },
  { value: 'hc', label: 'Hardcore' },
] as const;
const TRADE = [
  { value: 'trade', label: 'Trade' },
  { value: 'ssf', label: 'SSF' },
] as const;

export function ReadyCard({
  category,
  next,
  game,
  onPick,
}: {
  category: RunCategory;
  /** Number of the run to come. */
  next: number;
  game: GameId;
  onPick(category: RunCategory): void;
}) {
  return (
    <AnswerCard aria-label="Next run" className="grid grid-cols-[0.9fr_1.6fr] items-center gap-7">
      <div className="min-w-0">
        <CardTitle as="div">Ready · Run {next}</CardTitle>
        <div className="mt-1 font-mono text-[50px] leading-[1.05] font-bold text-muted/55">
          {formatSplit(0)}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap gap-3">
          <Segmented
            aria-label="Softcore or Hardcore"
            options={LIFE}
            value={category.hardcore ? 'hc' : 'sc'}
            onChange={(v) => onPick({ ...category, hardcore: v === 'hc' })}
          />
          <Segmented
            aria-label="Trade or SSF"
            options={TRADE}
            value={category.ssf ? 'ssf' : 'trade'}
            onChange={(v) => onPick({ ...category, ssf: v === 'ssf' })}
          />
        </div>
        <Insight>The clock starts when a new character enters {START_ZONE[game]}.</Insight>
      </div>
    </AnswerCard>
  );
}
