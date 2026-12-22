// History tab search + sold/bought filter. Kept for the session, also while the Open tab shows.
import type { HistoryQuery } from '@uberexile/domain/whisper-trade';
import { create } from 'zustand';

interface HistoryQueryState extends HistoryQuery {
  set(patch: Partial<HistoryQuery>): void;
}

export const useHistoryQuery = create<HistoryQueryState>((set) => ({
  text: '',
  side: 'all',
  set: (patch) => set(patch),
}));
