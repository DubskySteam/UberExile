// Main window only: the campaign run, as other tools show it. Campaign Splits sets it; Discord
// Presence reads it and says back what Discord shows of it, so the Splits page can show the same
// text. Not stored: it is rebuilt from the runs.
import type { GameId } from '@uberexile/domain';
import type { PresenceCampaign } from '@uberexile/domain/presence';
import { create } from 'zustand';

export interface CampaignProgress extends PresenceCampaign {
  game: GameId;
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
  (a !== null &&
    b !== null &&
    (Object.keys(a) as (keyof CampaignProgress)[]).every((k) => a[k] === b[k]));

export function setCampaignProgress(progress: CampaignProgress | null): void {
  if (!same(campaignShare.getState().progress, progress)) campaignShare.setState({ progress });
}

export function setCampaignShownInDiscord(text: string | null): void {
  if (campaignShare.getState().shownInDiscord !== text)
    campaignShare.setState({ shownInDiscord: text });
}
