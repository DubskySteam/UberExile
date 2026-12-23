import type { LogEvent } from '@uberexile/domain/log';
import type { PresenceActivity, PresenceCampaign } from '@uberexile/domain/presence';
import { createSession, reduceSession } from '@uberexile/domain/session';
import { describe, expect, it, vi } from 'vitest';
import type { FeatureContext } from '@/core/feature';
import type { DiscordRpcStatus } from '@/core/ipc';
import {
  DEFAULT_CLIENT_ID,
  type DiscordPresenceSettings,
  discordPresenceSettings,
} from './settings';
import { activateDiscordPresence, type PresenceDeps, usePresenceStore } from './store';

function fakeContext() {
  const ctx: FeatureContext = {
    getGame: () => 'poe1',
    onLogEvent: () => () => {},
    onLogLines: () => () => {},
  };
  return { ctx };
}

const run = (act: number, vsBestMs: number | null): PresenceCampaign => ({
  status: 'live',
  category: 'SC',
  act,
  vsBestMs,
  clockStartMs: null,
  timeMs: null,
  bestMs: null,
});

/** Mutable world + recorded calls. `changed()` = what core subscriptions would trigger. */
function fakeDeps() {
  const world = {
    settings: { ...discordPresenceSettings.defaults } as DiscordPresenceSettings,
    running: true,
    league: 'Standard' as string | null,
    error: null as string | null,
    session: createSession(1_000),
    campaign: null as PresenceCampaign | null,
    /** What the Splits page was last told Discord shows. */
    shown: undefined as string | null | undefined,
  };
  const sent: { clientId: string; activity: PresenceActivity }[] = [];
  let listener = () => {};
  let statusListener: (s: DiscordRpcStatus) => void = () => {};
  const deps: PresenceDeps = {
    setActivity: vi.fn(async (clientId: string, activity: PresenceActivity) => {
      sent.push({ clientId, activity });
      return world.error;
    }),
    clear: vi.fn(async () => {}),
    settings: () => world.settings,
    session: () => world.session,
    gameRunning: () => world.running,
    league: () => world.league,
    campaign: () => world.campaign,
    showCampaign: (text) => {
      world.shown = text;
    },
    subscribe: (l) => {
      listener = l;
      return () => {
        listener = () => {};
      };
    },
    listenStatus: (l) => {
      statusListener = l;
      return () => {};
    },
  };
  /** What the shared session tracker does with a log event. */
  const log = (event: LogEvent) => {
    world.session = reduceSession(world.session, event, 1_000, { game: 'poe1' });
  };
  return {
    log,
    world,
    sent,
    deps,
    changed: () => listener(),
    status: (s: DiscordRpcStatus) => statusListener(s),
  };
}

describe('discord presence store', () => {
  it('sends on start and on zone change, never the same activity twice', () => {
    const { ctx } = fakeContext();
    const { deps, sent, changed, log } = fakeDeps();
    const off = activateDiscordPresence(ctx, deps);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.clientId).toBe(DEFAULT_CLIENT_ID);
    expect(sent[0]?.activity.details).toBe('Path of Exile');

    log({ type: 'area.generated', areaId: 'MapWorldsStrand', level: 83, seed: 7 });
    log({ type: 'area.entered', area: 'Strand' });
    changed();
    changed();
    expect(sent).toHaveLength(2);
    expect(sent[1]?.activity.details).toBe('Strand · Area level 83');
    off();
  });

  it('nothing is sent while the game is off; closing the game clears', () => {
    const { ctx } = fakeContext();
    const { deps, world, sent, changed } = fakeDeps();
    world.running = false;
    const off = activateDiscordPresence(ctx, deps);
    expect(sent).toHaveLength(0);
    expect(deps.clear).not.toHaveBeenCalled();

    world.running = true;
    changed();
    expect(sent).toHaveLength(1);
    world.running = false;
    changed();
    expect(deps.clear).toHaveBeenCalledOnce();
    off();
    expect(deps.clear).toHaveBeenCalledOnce();
  });

  it('disabling clears; dispose clears a shown presence', () => {
    const { ctx } = fakeContext();
    const { deps, world, changed } = fakeDeps();
    const off = activateDiscordPresence(ctx, deps);
    world.settings = { ...world.settings, enabled: false };
    changed();
    expect(deps.clear).toHaveBeenCalledOnce();
    world.settings = { ...world.settings, enabled: true };
    changed();
    off();
    expect(deps.clear).toHaveBeenCalledTimes(2);
  });

  it('uses the override id and follows toggles and the league', () => {
    const { ctx } = fakeContext();
    const { deps, world, sent, changed } = fakeDeps();
    world.settings = { ...world.settings, clientId: '123456789012345678' };
    const off = activateDiscordPresence(ctx, deps);
    expect(sent[0]?.clientId).toBe('123456789012345678');
    world.league = 'Settlers';
    changed();
    expect(sent[1]?.activity.state).toBe('Settlers');
    world.settings = { ...world.settings, show: { ...world.settings.show, state: [] } };
    changed();
    expect(sent[2]?.activity.state).toBeNull();
    off();
  });

  it('notes when the presence was last sent, and forgets it once cleared', async () => {
    const { ctx } = fakeContext();
    const { deps, world, changed } = fakeDeps();
    const off = activateDiscordPresence(ctx, deps);
    await vi.waitFor(() => expect(usePresenceStore.getState().sentAt).toBeTypeOf('number'));
    world.running = false;
    changed();
    expect(usePresenceStore.getState().sentAt).toBeNull();
    off();
  });

  it('stores Rust status events and command errors', async () => {
    const { ctx } = fakeContext();
    const { deps, world, status } = fakeDeps();
    world.error = 'invalid input: bad id';
    const off = activateDiscordPresence(ctx, deps);
    await vi.waitFor(() => expect(usePresenceStore.getState().sendError).toBe(world.error));
    status({ state: 'connected', message: null });
    expect(usePresenceStore.getState().rpc.state).toBe('connected');
    off();
  });

  it('sends the campaign run and tells the Splits page once Discord shows it', async () => {
    const { ctx } = fakeContext();
    const { deps, world, sent, changed, status } = fakeDeps();
    const show = world.settings.show;
    world.settings = { ...world.settings, show: { ...show, state: [...show.state, 'campaign'] } };
    world.campaign = run(7, -246_000);
    const off = activateDiscordPresence(ctx, deps);
    await vi.waitFor(() => expect(usePresenceStore.getState().sentAt).not.toBeNull());
    expect(sent.at(-1)?.activity.state).toContain('Act 7 · −4:06 vs best');
    // Not connected yet: Discord shows nothing.
    expect(world.shown).toBeNull();
    status({ state: 'connected', message: null });
    expect(world.shown).toBe('Act 7 · −4:06 vs best');

    world.campaign = null;
    changed();
    expect(world.shown).toBeNull();
    expect(sent.at(-1)?.activity.state).not.toContain('Act');

    world.campaign = run(8, null);
    world.running = false;
    changed();
    expect(world.shown).toBeNull();
    off();
    expect(world.shown).toBeNull();
  });

  it('says nothing to the Splits page when Discord refused the presence', async () => {
    const { ctx } = fakeContext();
    const { deps, world, status } = fakeDeps();
    const show = world.settings.show;
    world.settings = { ...world.settings, show: { ...show, state: ['campaign'] } };
    world.campaign = run(2, -5_000);
    world.error = 'invalid input: bad id';
    const off = activateDiscordPresence(ctx, deps);
    status({ state: 'connected', message: null });
    await vi.waitFor(() => expect(usePresenceStore.getState().sendError).toBe(world.error));
    expect(world.shown).toBeNull();
    off();
  });

  it('says nothing to the Splits page while no line holds the run', () => {
    const { ctx } = fakeContext();
    const { deps, world, status } = fakeDeps();
    const show = { ...world.settings.show, campaignRun: false };
    world.settings = { ...world.settings, show };
    world.campaign = run(3, 12_000);
    const off = activateDiscordPresence(ctx, deps);
    status({ state: 'connected', message: null });
    expect(world.shown).toBeNull();
    off();
  });
});
