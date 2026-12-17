// Building blocks of the quick start: the stage on the left (progress, numeral, question) and the
// large choice tile the steps use for their answers.
import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';

export interface QuickStartStep {
  id: string;
  /** Short name: the progress bar's tooltip and the line above the title. */
  label: string;
  title: string;
  /** What the step is about, under the title. */
  lead: string;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** 1 → I … 10 → X; the quick start never has more steps. */
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);
const pad = (n: number) => String(n).padStart(2, '0');

export function Stage({
  steps,
  index,
  onSkip,
}: {
  steps: readonly QuickStartStep[];
  index: number;
  /** Absent on the last step, which only closes. */
  onSkip?: () => void;
}) {
  const step = steps[index];
  return (
    <section className="flex min-w-0 flex-col border-r border-border bg-panel px-14 pt-10 pb-8">
      <div className="flex items-center gap-3.5">
        <ol aria-label="Quick start steps" className="flex flex-1 gap-1.5">
          {steps.map((s, i) => (
            <li
              key={s.id}
              title={s.label}
              aria-current={i === index ? 'step' : undefined}
              className={cn('h-[3px] flex-1 rounded-full', i <= index ? 'bg-accent' : 'bg-border')}
            >
              <span className="sr-only">{s.label}</span>
            </li>
          ))}
        </ol>
        <span className="text-xs text-muted tabular-nums">
          {pad(index + 1)} / {pad(steps.length)}
        </span>
      </div>
      <span aria-hidden="true" className="mt-11 font-serif text-8xl leading-[0.85] text-border">
        {roman(index + 1)}
      </span>
      <p className="mt-5 text-xs font-semibold tracking-[0.3em] text-accent uppercase">
        {step?.label}
      </p>
      <h1 id="quick-start-title" className="mt-2.5 font-title text-4xl leading-tight font-semibold">
        {step?.title}
      </h1>
      <p className="mt-3.5 max-w-md leading-relaxed text-muted">{step?.lead}</p>
      <div className="mt-auto flex items-center justify-between gap-4 pt-6">
        {onSkip ? (
          <button
            type="button"
            onClick={onSkip}
            className="text-sm text-muted underline-offset-2 hover:text-text hover:underline"
          >
            Skip setup
          </button>
        ) : (
          <span />
        )}
        <span className="text-xs text-muted/70">Everything here is also in Settings</span>
      </div>
    </section>
  );
}

/** The app's diamond marker; `className` sets its size and colour (default: a gold one). */
export const Diamond = ({ className = 'size-2.5 bg-accent' }: { className?: string }) => (
  <span aria-hidden="true" className={cn('shrink-0 rotate-45', className)} />
);

/**
 * One answer of a radio group. `icon` sits at the top with the text at the bottom; `decor` is
 * drawn behind the text (a large numeral) and without an icon the text sits at the bottom.
 */
export function ChoiceTile({
  checked,
  onSelect,
  title,
  line,
  icon,
  decor,
  className,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  line: string;
  icon?: ReactNode;
  decor?: ReactNode;
  className?: string;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a large tile, not a bare radio input
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-xl border p-5 text-left transition duration-150 active:scale-[0.99]',
        icon ? 'justify-between' : 'justify-end',
        checked
          ? 'border-accent bg-panel-2 shadow-[0_14px_36px_-16px] shadow-accent/40 ring-1 ring-accent'
          : 'border-border bg-panel hover:border-muted',
        className,
      )}
    >
      {decor}
      {icon}
      <span className="relative flex flex-col gap-1">
        <span className="font-title text-lg font-semibold">{title}</span>
        <span className="text-sm text-muted">{line}</span>
      </span>
    </button>
  );
}
