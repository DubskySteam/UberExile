// This visit's progress, shared by the page and its header: which tab "Copy next" copies, and
// whether the glyph test is open. Not saved; the page resets it when it opens.
import { create } from 'zustand';

interface StashVisit {
  /** Index of the tab "Copy next" copies; the tab count once all are done. */
  next: number;
  testing: boolean;
}

export const useStashVisit = create<StashVisit>(() => ({ next: 0, testing: false }));

/** Where "Copy next" goes after tab `copied` was copied: on past it, never back, at most `count`. */
export const nextAfterCopy = (next: number, copied: number, count: number): number =>
  Math.min(Math.max(next, copied + 1), count);
