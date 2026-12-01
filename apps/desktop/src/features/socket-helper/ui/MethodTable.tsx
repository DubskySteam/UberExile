// Result table: chromatic spam vs bench recipes, cheapest first, best row highlighted.
import type { MethodResult } from '@uberexile/domain/sockets';
import { Info } from 'lucide-react';
import { cn } from '@/shared/ui';

const pct = (p: number) => (p >= 0.1 ? `${(p * 100).toFixed(1)}%` : `${(p * 100).toPrecision(2)}%`);
const num = (n: number) =>
  Number.isFinite(n) ? (n >= 100 ? Math.round(n).toLocaleString('en-US') : n.toFixed(1)) : '∞';

const CAVEAT =
  "Community model (Siveran's calculator; its weights are estimates, not GGG data). Bench recipes are assumed to roll the remaining sockets with the normal weights. Recipe costs are from late 2026 and can change between leagues.";

export function MethodTable({ rows }: { rows: MethodResult[] }) {
  return (
    <div className="flex flex-col gap-2">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-panel text-left text-xs text-muted">
          <tr>
            <th className="py-1 font-normal">Method</th>
            <th className="text-right font-normal">Cost / try</th>
            <th className="text-right font-normal">Success</th>
            <th className="text-right font-normal">Expected cost</th>
            <th className="text-right font-normal">Std. dev.</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={cn('border-t border-border', r.best && 'bg-panel-2 text-accent')}
            >
              <td className="py-1.5">
                {r.label}
                {r.best && <span className="ml-2 text-xs uppercase">best</span>}
              </td>
              <td className="text-right font-mono">{r.costPerTry}</td>
              <td className="text-right font-mono">{pct(r.chance)}</td>
              <td className="text-right font-mono">{num(r.expectedCost)} chrom</td>
              <td className="text-right font-mono text-muted">± {num(r.stdDev)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex items-start gap-1.5 text-xs text-muted" title={CAVEAT}>
        <Info className="mt-0.5 size-3.5 shrink-0" />
        <span>{CAVEAT}</span>
      </p>
    </div>
  );
}
