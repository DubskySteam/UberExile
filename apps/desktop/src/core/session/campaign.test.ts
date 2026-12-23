import { beforeEach, describe, expect, it } from 'vitest';
import {
  type CampaignProgress,
  campaignShare,
  setCampaignProgress,
  setCampaignShownInDiscord,
} from './campaign';

const run = (act: number, vsBestMs: number | null): CampaignProgress => ({
  game: 'poe1',
  status: 'live',
  category: 'SC',
  act,
  vsBestMs,
  clockStartMs: 1_000,
  timeMs: null,
  bestMs: null,
});

describe('campaign share', () => {
  beforeEach(() => campaignShare.setState({ progress: null, shownInDiscord: null }));

  it('only tells listeners about a real change', () => {
    let calls = 0;
    const off = campaignShare.subscribe(() => calls++);
    setCampaignProgress(run(7, -246_000));
    setCampaignProgress(run(7, -246_000));
    setCampaignShownInDiscord('Act 7 · −4:06 vs best');
    setCampaignShownInDiscord('Act 7 · −4:06 vs best');
    setCampaignProgress(run(8, -246_000));
    setCampaignProgress(null);
    off();
    expect(calls).toBe(4);
    expect(campaignShare.getState()).toEqual({
      progress: null,
      shownInDiscord: 'Act 7 · −4:06 vs best',
    });
  });
});
