// Data the Export page turns into images. Features own the files (trade history, map runs,
// campaign runs) and can't be imported by the export feature, so they publish their stores here.
// Main window only.
import type { GameId } from '@uberexile/domain';
import { EMPTY_MAP_HISTORY, type MapHistory } from '@uberexile/domain/session';
import type { SplitsState } from '@uberexile/domain/splits';
import type { HistoryEntry } from '@uberexile/domain/whisper-trade';
import { create } from 'zustand';

export interface ExportData {
  /** Finished trades, newest first. */
  trades: readonly HistoryEntry[];
  /** Stored map runs and play sessions. */
  mapHistory: MapHistory;
  /** Timed campaign runs, per game and league. */
  campaignRuns: readonly LeagueCampaignRuns[];
}

export interface LeagueCampaignRuns {
  game: GameId;
  league: string;
  state: SplitsState;
}

export const EMPTY_EXPORT_DATA: ExportData = {
  trades: [],
  mapHistory: EMPTY_MAP_HISTORY,
  campaignRuns: [],
};

export const useExportData = create<ExportData>(() => EMPTY_EXPORT_DATA);

interface ValueStore<T> {
  useStore: {
    getState(): { value: T };
    subscribe(listener: (s: { value: T }) => void): () => void;
  };
}

/** Mirrors a persisted store into one slot of the export data until the disposer runs. */
export function publishExportData<K extends keyof ExportData>(
  key: K,
  store: ValueStore<ExportData[K]>,
): () => void {
  const push = (value: ExportData[K]) =>
    useExportData.setState({ [key]: value } as Pick<ExportData, K>);
  push(store.useStore.getState().value);
  return store.useStore.subscribe((s) => push(s.value));
}
