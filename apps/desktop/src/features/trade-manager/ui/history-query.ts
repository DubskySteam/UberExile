// History tab search + sold/bought filter, shared by the page header and the list. Session only.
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
