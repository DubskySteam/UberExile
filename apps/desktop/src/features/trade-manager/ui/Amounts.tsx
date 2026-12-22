// A currency amount with a small coloured orb, so chaos and divine read apart at a glance.
import type { CurrencyAmount } from '@uberexile/domain/whisper-trade';
import { cn } from '@/shared/ui';
import { shortCurrency } from '../format';
import { formatAmount } from './history-format';

const ORB: Record<string, string> = { chaos: 'bg-chaos', divine: 'bg-divine' };

export function Amount({ currency, amount, className }: CurrencyAmount & { className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap', className)}>
      <span
        aria-hidden
        className={cn('size-2 shrink-0 rounded-full', ORB[currency] ?? 'bg-muted')}
      />
      <span className="truncate">
        {formatAmount(amount)} {shortCurrency(currency)}
      </span>
    </span>
  );
}
