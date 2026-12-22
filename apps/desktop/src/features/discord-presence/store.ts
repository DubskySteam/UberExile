// Discord presence wiring. Main window only. The session comes from the shared session tracker,
// the text from @uberexile/domain/presence, and all I/O from `deps`.
import type { GameId } from '@uberexile/domain';
import type { PresenceActivity } from '@uberexile/domain/presence';
import type { SessionState } from '@uberexile/domain/session';
import { create } from 'zustand';
import type { FeatureContext } from '@/core/feature';
import type { DiscordRpcStatus } from '@/core/ipc';
import { presenceTarget } from './format';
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
  /** Calls `listener` when settings, the session, the game window or the league may have changed. */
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

  const sync = () => {
    const game = ctx.getGame();
    const input = { session: deps.session(), league: deps.league(game) };
    const target = presenceTarget(deps.settings(), deps.gameRunning(), input, game);
    const key = target ? JSON.stringify(target) : null;
    if (key === lastKey) return;
    lastKey = key;
    if (target) {
      void deps.setActivity(target.clientId, target.activity).then((error) => {
        if (key !== lastKey) return;
        usePresenceStore.setState(
          error === null ? { sendError: null, sentAt: Date.now() } : { sendError: error },
        );
      });
    } else {
      usePresenceStore.setState({ sendError: null, sentAt: null });
      void deps.clear();
    }
  };

  const offs = [
    deps.subscribe(sync),
    deps.listenStatus((rpc) => usePresenceStore.setState({ rpc })),
  ];
  sync();

  return () => {
    for (const off of offs) off();
    if (lastKey !== null) void deps.clear();
    lastKey = null;
  };
}
