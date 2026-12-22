// Every way: chromatics by hand and every bench recipe that fits, cheapest first, the cheapest
// marked, a bar for the expected cost. The spread of the cost is in each row's tooltip.
import type { MethodResult } from '@uberexile/domain/sockets';
import { Info } from 'lucide-react';
import { Card, cn } from '@/shared/ui';
import { formatChance, formatCost } from '../answer';

const CAVEAT =
  "Community model (Siveran's calculator; its weights are estimates, not GGG data). Bench recipes are assumed to roll the remaining sockets with the normal weights. Recipe costs are from late 2026 and can change between leagues.";

export function MethodTable({ rows }: { rows: readonly MethodResult[] }) {
  const finite = rows.map((r) => r.expectedCost).filter(Number.isFinite);
  const most = Math.max(1, ...finite);
  return (
    <Card
      fill
      aria-label="Every way"
      title="Every way"
      actions={
        <span className="text-xs text-muted">expected chromatics, the bench costs included</span>
      }
      className="min-h-0 flex-1"
    >
      <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
        <colgroup>
          <col />
          <col className="w-[70px]" />
          <col className="w-[70px]" />
          <col className="w-20" />
          <col className="w-[27%]" />
        </colgroup>
        <thead className="text-[11px] tracking-[0.08em] text-muted uppercase">
          <tr className="[&>th]:sticky [&>th]:top-0 [&>th]:border-b [&>th]:border-border [&>th]:bg-panel [&>th]:pb-1.5 [&>th]:font-normal">
            <th className="text-left">Method</th>
            <th className="text-right">Cost / try</th>
            <th className="text-right">Chance</th>
            <th className="text-right">Expected</th>
            <th>
              <span className="sr-only">Expected, as a bar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              title={Number.isFinite(r.stdDev) ? `± ${formatCost(r.stdDev)} chromatics` : undefined}
              className={cn(
                'h-[33px] [&>td]:border-b [&>td]:border-border/60',
                r.best && 'bg-accent/10 text-accent',
              )}
            >
              <td className="truncate pl-1">{r.label}</td>
              <td className="text-right font-mono">{r.costPerTry}</td>
              <td className="text-right font-mono text-soft">{formatChance(r.chance)}</td>
              <td className="text-right font-mono font-semibold">{formatCost(r.expectedCost)}</td>
              <td className="pr-1 pl-4">
                <span className="block h-1.5 overflow-hidden rounded-full bg-panel-2">
                  <i
                    className={cn(
                      'block h-full rounded-full',
                      r.best ? 'bg-accent' : 'bg-accent/45',
                    )}
                    style={{
                      width: `${Number.isFinite(r.expectedCost) ? (r.expectedCost / most) * 100 : 100}%`,
                    }}
                  />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        <span>{CAVEAT}</span>
      </p>
    </Card>
  );
}
