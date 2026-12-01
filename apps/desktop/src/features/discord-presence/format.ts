// Pure helpers for Discord presence: what to send, and how the status reads.
import { GAME_LABEL, type GameId } from '@uberexile/domain';
import {
  buildPresence,
  type PresenceActivity,
  type PresenceInput,
} from '@uberexile/domain/presence';
import type { DiscordRpcStatus } from '@/core/ipc';
import { DEFAULT_CLIENT_ID, type DiscordPresenceSettings } from './settings';

export function effectiveClientId(s: DiscordPresenceSettings): string {
  return s.clientId || DEFAULT_CLIENT_ID;
}

export interface PresenceTarget {
  clientId: string;
  activity: PresenceActivity;
}

/** The presence to show right now, or null to clear it. */
export function presenceTarget(
  s: DiscordPresenceSettings,
  gameRunning: boolean,
  input: PresenceInput,
  game: GameId,
): PresenceTarget | null {
  const clientId = effectiveClientId(s);
  if (!s.enabled || !gameRunning || !clientId) return null;
  return { clientId, activity: buildPresence(input, s.show, game) };
}

export interface StatusView {
  label: string;
  tone: 'neutral' | 'accent' | 'success' | 'danger';
  detail: string | null;
}

export function statusView(
  s: DiscordPresenceSettings,
  gameRunning: boolean,
  rpc: DiscordRpcStatus,
  sendError: string | null,
  game: GameId,
): StatusView {
  if (!s.enabled) return { label: 'Off', tone: 'neutral', detail: null };
  if (sendError) return { label: 'Error', tone: 'danger', detail: sendError };
  if (!gameRunning) {
    const detail = `Your presence shows while ${GAME_LABEL[game]} is running.`;
    return { label: 'Waiting for the game', tone: 'neutral', detail };
  }
  switch (rpc.state) {
    case 'connected':
      return { label: 'Connected', tone: 'success', detail: null };
    case 'discordNotRunning':
      return {
        label: 'Discord not running',
        tone: 'neutral',
        detail: 'Start the Discord desktop app; UberExile retries every 15 s.',
      };
    case 'error':
      return { label: 'Error', tone: 'danger', detail: rpc.message };
    default:
      return { label: 'Connecting', tone: 'accent', detail: null };
  }
}

/** Discord-style elapsed time: `04:10`, `1:02:03`. */
export function formatElapsed(ms: number): string {
  const total = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
