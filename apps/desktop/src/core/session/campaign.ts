// Main window only: the campaign run in progress, as other tools show it. Campaign Splits sets the
// act and the gap to the best run; Discord Presence reads them and says back what Discord shows of
// them, so the Splits page can show the same text. Not stored: it is rebuilt from the runs.
import type { GameId } from '@uberexile/domain';
import { create } from 'zustand';

export interface CampaignProgress {
  game: GameId;
  /** The act being played. */
  act: number;
  /** Against the best run at the last split; null before the first split or without a best run. */
  vsBestMs: number | null;
}

interface CampaignShare {
  /** Null while no run is being timed. */
  progress: CampaignProgress | null;
  /** The text Discord shows for the run; null while no presence line holds it. */
  shownInDiscord: string | null;
}

export const campaignShare = create<CampaignShare>(() => ({
  progress: null,
  shownInDiscord: null,
}));

const same = (a: CampaignProgress | null, b: CampaignProgress | null) =>
  a === b ||
  (a !== null && b !== null && a.game === b.game && a.act === b.act && a.vsBestMs === b.vsBestMs);

export function setCampaignProgress(progress: CampaignProgress | null): void {
  if (!same(campaignShare.getState().progress, progress)) campaignShare.setState({ progress });
}

export function setCampaignShownInDiscord(text: string | null): void {
  if (campaignShare.getState().shownInDiscord !== text)
    campaignShare.setState({ shownInDiscord: text });
}
