// The presence during a campaign run. Synthetic input (no real log data needed: it is the run as
// Campaign Splits shares it).
import { describe, expect, it } from 'vitest';
import { createSession } from '../session';
import { campaignPresence } from './campaign';
import { DEFAULT_PRESENCE_FIELDS, type PresenceFields } from './fields';
import type { PresenceCampaign } from './lines';
import { buildPresence, type PresenceApp } from './presence';

const MIN = 60_000;
const LIVE: PresenceCampaign = {
  status: 'live',
  category: 'HC SSF',
  act: 7,
  vsBestMs: -(4 * MIN + 6_000),
  clockStartMs: 1_000_000,
  timeMs: null,
  bestMs: 4 * 60 * MIN + 12 * MIN + 33_000,
};
const APP: PresenceApp = { hoverText: 'UberExile', button: null };
const session = {
  ...createSession(1_000),
  character: { name: 'Exile', characterClass: 'Witch', level: 40 },
};

describe('campaignPresence', () => {
  it('is the category, the act and the gap, with the run as the timer', () => {
    expect(campaignPresence(LIVE)).toEqual({
      details: 'Campaign speedrun · HC SSF',
      state: 'Act 7 · −4:06 vs best',
      startMs: 1_000_000,
      largeText: 'Best run 4:12:33',
    });
  });

  it('has no gap or best run on a first run, and no timer while the clock stands', () => {
    const first = { ...LIVE, vsBestMs: null, bestMs: null, clockStartMs: null };
    expect(campaignPresence(first)).toEqual({
      details: 'Campaign speedrun · HC SSF',
      state: 'Act 7',
      startMs: null,
      largeText: null,
    });
  });

  it('says where a Hardcore run died, and what a finished run came to', () => {
    const died = { ...LIVE, status: 'died' as const, act: 6, timeMs: 3 * 60 * MIN };
    expect(campaignPresence(died)).toMatchObject({ state: 'Died in Act 6', startMs: null });
    const done = {
      ...LIVE,
      status: 'finished' as const,
      act: 10,
      vsBestMs: -(3 * MIN + 10_000),
      timeMs: 4 * 60 * MIN + 8 * MIN + 12_000,
    };
    expect(campaignPresence(done)).toMatchObject({
      state: 'Done in 4:08:12 · −3:10 vs best',
      startMs: null,
    });
    expect(campaignPresence({ ...done, vsBestMs: null }).state).toBe('Done in 4:08:12');
  });
});

describe('buildPresence with a campaign run', () => {
  const build = (f: Partial<PresenceFields>, campaign: PresenceCampaign | null) =>
    buildPresence(
      { session, league: 'Standard', campaign },
      { ...DEFAULT_PRESENCE_FIELDS, ...f },
      'poe1',
      APP,
    );

  it("takes the lines, the timer and the large picture's hover; keeps the pictures", () => {
    expect(build({}, LIVE)).toEqual({
      details: 'Campaign speedrun · HC SSF',
      state: 'Act 7 · −4:06 vs best',
      startMs: 1_000_000,
      largeImageKey: 'poe_logo',
      largeText: 'Best run 4:12:33',
      smallImageKey: 'logo',
      smallText: 'UberExile',
      buttons: [],
    });
    expect(build({ largeImage: 'app', cornerImage: false }, LIVE)).toMatchObject({
      largeImageKey: 'logo',
      largeText: 'Best run 4:12:33',
      smallImageKey: null,
    });
  });

  it("leaves the player's lines alone when turned off or without a run", () => {
    const own = { details: 'Witch · Level 40', state: 'Standard' };
    const lines: Partial<PresenceFields> = { details: ['class', 'level'], state: ['league'] };
    expect(build({ ...lines, campaignRun: false }, LIVE)).toMatchObject(own);
    expect(build({ ...lines }, null)).toMatchObject(own);
  });
});
