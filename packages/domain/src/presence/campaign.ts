// The presence during a campaign run, when the player lets it take the whole presence: what the
// run is, where it stands against the best run, and the run's own clock as Discord's timer.
import { campaignPresenceText, type PresenceCampaign, runClock, vsBestText } from './lines';

export interface CampaignPresence {
  details: string;
  state: string;
  /** The run's clock while it runs; null while it stands or once the run ended. */
  startMs: number | null;
  /** Hover text of the large picture: the best run's time; null without one. */
  largeText: string | null;
}

/** `Campaign speedrun · HC SSF` over what the run is doing. */
export function campaignPresence(c: PresenceCampaign): CampaignPresence {
  return {
    details: `Campaign speedrun · ${c.category}`,
    state: runState(c),
    startMs: c.status === 'live' ? c.clockStartMs : null,
    largeText: c.bestMs !== null ? `Best run ${runClock(c.bestMs)}` : null,
  };
}

/** `Act 7 · −4:06 vs best`, `Died in Act 6` or `Done in 4:08:12 · −3:10 vs best`. */
function runState(c: PresenceCampaign): string {
  if (c.status === 'live') return campaignPresenceText(c);
  if (c.status === 'died') return `Died in Act ${c.act}`;
  return [`Done in ${runClock(c.timeMs ?? 0)}`, vsBestText(c.vsBestMs)].filter(Boolean).join(' · ');
}
