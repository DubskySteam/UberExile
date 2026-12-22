// Discord presence wiring. Main window only. The session comes from the shared session tracker,
// the text from @uberexile/domain/presence, and all I/O from `deps`.
import type { GameId } from '@uberexile/domain';
import type { PresenceActivity, PresenceCampaign } from '@uberexile/domain/presence';
import type { SessionState } from '@uberexile/domain/session';
import { create } from 'zustand';
import type { FeatureContext } from '@/core/feature';
import type { DiscordRpcStatus } from '@/core/ipc';
import { campaignShown, presenceTarget } from './format';
import type { DiscordPresenceSettings } from './settings';

export interface PresenceDeps {
  /** Resolves to an error message, or null when queued. */
  setActivity(clientId: string, activity: PresenceActivity): Promise<string | null>;
  clear(): Promise<void>;
  settings(): DiscordPresenceSettings;
  /** The current play session. */
  session(): SessionState;
  gameRunning(): boolean;
  league(game: GameId): string | null;
  /** The campaign run Campaign Splits times in this game, if any. */
  campaign(game: GameId): PresenceCampaign | null;
  /** Tells the Splits page what Discord shows of the run; null = nothing. */
  showCampaign(text: string | null): void;
  /**
   * Calls `listener` when settings, the session, the game window, the league or the campaign run
   * may have changed.
   */
  subscribe(listener: () => void): () => void;
  listenStatus(listener: (status: DiscordRpcStatus) => void): () => void;
}

export const RPC_OFF: DiscordRpcStatus = { state: 'off', message: null };

interface PresenceState {
  rpc: DiscordRpcStatus;
  /** Set when the command itself failed (e.g. invalid id); cleared by the next send. */
  sendError: string | null;
  /** When the presence was last sent without an error; null once cleared or before the first. */
  sentAt: number | null;
}

const IDLE: PresenceState = { rpc: RPC_OFF, sendError: null, sentAt: null };

export const usePresenceStore = create<PresenceState>(() => IDLE);

export function activateDiscordPresence(ctx: FeatureContext, deps: PresenceDeps): () => void {
  usePresenceStore.setState(IDLE);
  /** JSON of the last target sent; null = cleared (or nothing sent yet). */
  let lastKey: string | null = null;
  /** The run's text in the last target; shown on the Splits page only once Discord took it. */
  let campaign: string | null = null;
  const share = () => {
    const { rpc, sendError } = usePresenceStore.getState();
    deps.showCampaign(rpc.state === 'connected' && sendError === null ? campaign : null);
  };

  const sync = () => {
    const game = ctx.getGame();
    const settings = deps.settings();
    const gameRunning = deps.gameRunning();
    const input = {
      session: deps.session(),
      league: deps.league(game),
      campaign: deps.campaign(game),
    };
    const target = presenceTarget(settings, gameRunning, input, game);
    const key = target ? JSON.stringify(target) : null;
    if (key === lastKey) return;
    lastKey = key;
    campaign = target ? campaignShown(settings, gameRunning, input) : null;
    if (target) {
      void deps.setActivity(target.clientId, target.activity).then((error) => {
        if (key !== lastKey) return;
        usePresenceStore.setState(
          error === null ? { sendError: null, sentAt: Date.now() } : { sendError: error },
        );
        share();
      });
    } else {
      usePresenceStore.setState({ sendError: null, sentAt: null });
      void deps.clear();
    }
    share();
  };

  const offs = [
    deps.subscribe(sync),
    deps.listenStatus((rpc) => {
      usePresenceStore.setState({ rpc });
      share();
    }),
  ];
  sync();

  return () => {
    for (const off of offs) off();
    if (lastKey !== null) void deps.clear();
    lastKey = null;
    deps.showCampaign(null);
  };
}
