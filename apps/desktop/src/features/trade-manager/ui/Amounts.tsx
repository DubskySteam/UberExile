// Currency amounts with a small coloured orb, so chaos and divine read apart at a glance.
import type { CurrencyAmount } from '@uberexile/domain/whisper-trade';
import { cn } from '@/shared/ui';
import { formatAmount } from './history-format';

const ORB: Record<string, string> = { chaos: 'bg-chaos', divine: 'bg-divine' };

export function Amount({ currency, amount, className }: CurrencyAmount & { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap', className)}>
      <span
        aria-hidden
        className={cn('size-2 shrink-0 rounded-full', ORB[currency] ?? 'bg-muted')}
      />
      <span className="tabular-nums">{formatAmount(amount)}</span>
      <span className="text-muted">{currency}</span>
    </span>
  );
}

export function Amounts({
  list,
  empty,
  className,
}: {
  list: readonly CurrencyAmount[];
  empty: string;
  className?: string;
}) {
  if (list.length === 0) return <span className={cn('text-muted', className)}>{empty}</span>;
  return (
    <span className={cn('inline-flex flex-wrap gap-x-3 gap-y-0.5', className)}>
      {list.map((a) => (
        <Amount key={a.currency} {...a} />
      ))}
    </span>
  );
}
