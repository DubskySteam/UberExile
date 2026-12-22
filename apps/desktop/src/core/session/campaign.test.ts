import { beforeEach, describe, expect, it } from 'vitest';
import { campaignShare, setCampaignProgress, setCampaignShownInDiscord } from './campaign';

describe('campaign share', () => {
  beforeEach(() => campaignShare.setState({ progress: null, shownInDiscord: null }));

  it('only tells listeners about a real change', () => {
    let calls = 0;
    const off = campaignShare.subscribe(() => calls++);
    setCampaignProgress({ game: 'poe1', act: 7, vsBestMs: -246_000 });
    setCampaignProgress({ game: 'poe1', act: 7, vsBestMs: -246_000 });
    setCampaignShownInDiscord('Act 7 · −4:06 vs best');
    setCampaignShownInDiscord('Act 7 · −4:06 vs best');
    setCampaignProgress({ game: 'poe1', act: 8, vsBestMs: -246_000 });
    setCampaignProgress(null);
    off();
    expect(calls).toBe(4);
    expect(campaignShare.getState()).toEqual({
      progress: null,
      shownInDiscord: 'Act 7 · −4:06 vs best',
    });
  });
});
