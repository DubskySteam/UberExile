import type { PresenceCampaign, PresencePart } from '@uberexile/domain/presence';
import { createSession } from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import {
  appDisplayName,
  campaignShown,
  effectiveClientId,
  formatElapsed,
  PRESENCE_APP,
  presenceCampaign,
  presenceInsight,
  presenceTarget,
  statusView,
} from './format';
import { DEFAULT_CLIENT_ID, discordPresenceSettings, PRESENCE_APPS } from './settings';

const defaults = discordPresenceSettings.defaults;
const input = { session: createSession(0), league: 'Standard' };
const off = { state: 'off', message: null } as const;

describe('presenceTarget', () => {
  it('null when disabled or the game is not running', () => {
    expect(presenceTarget({ ...defaults, enabled: false }, true, input, 'poe1')).toBeNull();
    expect(presenceTarget(defaults, false, input, 'poe1')).toBeNull();
  });

  it('game closed + showWithoutGame: "Not in game", with the website button', () => {
    const s = { ...defaults, showWithoutGame: true };
    const activity = presenceTarget(s, false, input, 'poe1')?.activity;
    expect(activity?.details).toBe('Not in game');
    expect(activity?.largeImageKey).toBe('logo');
    expect(activity?.buttons).toEqual([PRESENCE_APP.button]);
    expect(presenceTarget(s, true, input, 'poe1')?.activity.largeImageKey).toBe('poe_logo');
    expect(presenceTarget({ ...s, enabled: false }, false, input, 'poe1')).toBeNull();
  });

  it('default id unless overridden', () => {
    expect(presenceTarget(defaults, true, input, 'poe1')?.clientId).toBe(DEFAULT_CLIENT_ID);
    const own = { ...defaults, clientId: '123456789012345678' };
    expect(effectiveClientId(own)).toBe('123456789012345678');
    expect(appDisplayName(own)).toBe('Your application');
  });

  it('the picked application sets the id and the name; an own id wins', () => {
    const cute = { ...defaults, application: 'cuteexile' as const };
    expect(effectiveClientId(cute)).toBe(PRESENCE_APPS.cuteexile.clientId);
    expect(appDisplayName(cute)).toBe('CuteExile');
    expect(appDisplayName(defaults)).toBe('UberExile');
    expect(effectiveClientId({ ...cute, clientId: '123456789012345678' })).toBe(
      '123456789012345678',
    );
  });
});

describe('the campaign run', () => {
  const run: PresenceCampaign = {
    status: 'live',
    category: 'HC',
    act: 7,
    vsBestMs: -246_000,
    clockStartMs: 1_000,
    timeMs: null,
    bestMs: null,
  };
  const withRun = { ...input, campaign: run };
  const show = { ...defaults.show, details: ['zone', 'campaign'] satisfies PresencePart[] };
  // The Campaign part on a line, with the run not taking the whole presence.
  const s = { ...defaults, show: { ...show, campaignRun: false } };

  it('comes from Campaign Splits only for the game the presence is for', () => {
    expect(presenceCampaign({ game: 'poe1', ...run }, 'poe1')).toEqual(run);
    expect(presenceCampaign({ game: 'poe2', ...run }, 'poe1')).toBeNull();
    expect(presenceCampaign(null, 'poe1')).toBeNull();
  });

  it('takes the whole presence by default, and the Splits page repeats its second line', () => {
    const target = presenceTarget(defaults, true, withRun, 'poe1')?.activity;
    expect([target?.details, target?.state, target?.startMs]).toEqual([
      'Campaign speedrun · HC',
      'Act 7 · −4:06 vs best',
      1_000,
    ]);
    expect(campaignShown(defaults, true, withRun)).toBe('Act 7 · −4:06 vs best');
    expect(campaignShown(defaults, true, input)).toBeNull();
  });

  it('is what the line shows while a line holds the part and the game runs', () => {
    expect(campaignShown(s, true, withRun)).toBe('Act 7 · −4:06 vs best');
    expect(presenceTarget(s, true, withRun, 'poe1')?.activity.details).toBe(
      'Act 7 · −4:06 vs best',
    );
    expect(
      campaignShown({ ...defaults, show: { ...defaults.show, campaignRun: false } }, true, withRun),
    ).toBeNull();
    expect(campaignShown(s, false, withRun)).toBeNull();
    expect(campaignShown({ ...s, enabled: false }, true, withRun)).toBeNull();
    expect(campaignShown(s, true, input)).toBeNull();
  });
});

describe('statusView', () => {
  it.each([
    [{ ...defaults, enabled: false }, true, off, null, 'Off'],
    [defaults, false, off, null, 'Waiting for the game'],
    [defaults, true, off, null, 'Connecting'],
    [defaults, true, { state: 'connected', message: null }, null, 'Connected'],
    [defaults, true, { state: 'discordNotRunning', message: 'x' }, null, 'Discord not running'],
    [defaults, true, { state: 'error', message: 'Invalid Client ID' }, null, 'Error'],
    [defaults, true, off, 'invalid input', 'Error'],
  ] as const)('%#', (s, running, rpc, err, label) => {
    expect(statusView(s, running, rpc, err, 'poe1').label).toBe(label);
  });

  it('game closed + showWithoutGame: connects instead of waiting', () => {
    const s = { ...defaults, showWithoutGame: true };
    const view = statusView(s, false, { state: 'connected', message: null }, null, 'poe1');
    expect(view.label).toBe('Connected');
    expect(view.detail).toBe('Showing "Not in game" until Path of Exile starts.');
    expect(statusView(s, false, off, null, 'poe1').label).toBe('Connecting');
  });

  it('error detail comes from Discord', () => {
    const rpc = { state: 'error', message: 'Invalid Client ID' } as const;
    expect(statusView(defaults, true, rpc, null, 'poe1').detail).toBe('Invalid Client ID');
  });
});

describe('formatElapsed', () => {
  it.each([
    [0, '00:00'],
    [-5, '00:00'],
    [250_000, '04:10'],
    [3_723_000, '1:02:03'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatElapsed(ms)).toBe(text);
  });
});

describe('presenceInsight', () => {
  const connected = { state: 'connected', message: null } as const;
  const view = (s: typeof defaults, running = true) =>
    presenceInsight(statusView(s, running, connected, null, 'poe1'), s, input);

  it('says why a campaign run fills the presence', () => {
    const campaign: PresenceCampaign = {
      status: 'live',
      category: 'SC',
      act: 2,
      vsBestMs: null,
      clockStartMs: null,
      timeMs: null,
      bestMs: null,
    };
    const status = statusView(defaults, true, connected, null, 'poe1');
    expect(presenceInsight(status, defaults, { ...input, campaign })).toBe(
      'A campaign run fills the presence, its clock the timer; your lines come back after it.',
    );
  });

  it('says what the status asks for first', () => {
    expect(view(defaults, false)).toBe('Your presence shows while Path of Exile is running.');
    expect(view({ ...defaults, showWithoutGame: true }, false)).toBe(
      'Showing "Not in game" until Path of Exile starts.',
    );
    expect(view({ ...defaults, enabled: false })).toBeNull();
  });

  it('else what the timer counts', () => {
    const timer = (t: 'zone' | 'session' | 'off') =>
      view({ ...defaults, show: { ...defaults.show, timer: t } });
    expect(timer('zone')).toMatch(/^The timer counts your time in this zone/);
    expect(timer('session')).toMatch(/^The timer counts from when UberExile started/);
    expect(timer('off')).toMatch(/Activity Privacy/);
  });
});
