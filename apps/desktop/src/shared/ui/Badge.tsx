import type { ReactNode } from 'react';
import { cn } from './cn';

type Tone = 'neutral' | 'accent' | 'success' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'border-border text-muted',
  accent: 'border-accent/50 text-accent',
  success: 'border-success/50 text-success',
  danger: 'border-danger/50 text-danger',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn('rounded border px-1.5 py-0.5 text-[11px] leading-none uppercase', TONES[tone])}
    >
      {children}
    </span>
  );
}
