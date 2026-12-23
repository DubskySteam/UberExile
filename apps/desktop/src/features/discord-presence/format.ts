// Pure helpers for Discord presence: what to send, and how the status reads.
import { GAME_LABEL, type GameId } from '@uberexile/domain';
import {
  buildIdlePresence,
  buildPresence,
  campaignPresence,
  campaignPresenceText,
  PRESENCE_IDLE_TEXT,
  type PresenceActivity,
  type PresenceApp,
  type PresenceCampaign,
  type PresenceInput,
} from '@uberexile/domain/presence';
import type { DiscordRpcStatus } from '@/core/ipc';
import { PROJECT } from '@/core/project';
import type { CampaignProgress } from '@/core/session/main';
import { type DiscordPresenceSettings, PRESENCE_APPS } from './settings';

/** Hover text on the app's mark and the website button. */
export const PRESENCE_APP: PresenceApp = {
  hoverText: 'UberExile',
  button: { label: 'Visit website', url: PROJECT.site },
};

export function effectiveClientId(s: DiscordPresenceSettings): string {
  return s.clientId || PRESENCE_APPS[s.application].clientId;
}

/** The name Discord shows for the application in use. */
export function appDisplayName(s: DiscordPresenceSettings): string {
  return s.clientId ? 'Your application' : PRESENCE_APPS[s.application].name;
}

export interface PresenceTarget {
  clientId: string;
  activity: PresenceActivity;
}

/** The game's presence while it runs, "Not in game" while it is closed (for the page preview too). */
export function presenceActivity(
  s: DiscordPresenceSettings,
  gameRunning: boolean,
  input: PresenceInput,
  game: GameId,
): PresenceActivity {
  return gameRunning || !s.showWithoutGame
    ? buildPresence(input, s.show, game, PRESENCE_APP)
    : buildIdlePresence(s.show, game, PRESENCE_APP);
}

/** The presence to show right now, or null to clear it. */
export function presenceTarget(
  s: DiscordPresenceSettings,
  gameRunning: boolean,
  input: PresenceInput,
  game: GameId,
): PresenceTarget | null {
  const clientId = effectiveClientId(s);
  if (!s.enabled || !clientId || (!gameRunning && !s.showWithoutGame)) return null;
  return { clientId, activity: presenceActivity(s, gameRunning, input, game) };
}

/** The campaign run from Campaign Splits, when it is in the game the presence is for. */
export function presenceCampaign(
  p: CampaignProgress | null,
  game: GameId,
): PresenceCampaign | null {
  if (!p || p.game !== game) return null;
  const { game: _, ...run } = p;
  return run;
}

/**
 * The run's text in the presence being sent, for the Splits page to repeat: the second line while
 * the run takes the whole presence, else the Campaign part's text. Null when no run is shown, or no
 * presence (or only "Not in game") goes out.
 */
export function campaignShown(
  s: DiscordPresenceSettings,
  gameRunning: boolean,
  input: PresenceInput,
): string | null {
  if (!s.enabled || !gameRunning || !input.campaign) return null;
  if (s.show.campaignRun) return campaignPresence(input.campaign).state;
  if (![...s.show.details, ...s.show.state].includes('campaign')) return null;
  return campaignPresenceText(input.campaign) || null;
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
  if (!gameRunning && !s.showWithoutGame) {
    const detail = `Your presence shows while ${GAME_LABEL[game]} is running.`;
    return { label: 'Waiting for the game', tone: 'neutral', detail };
  }
  switch (rpc.state) {
    case 'connected': {
      const detail = gameRunning
        ? null
        : `Showing "${PRESENCE_IDLE_TEXT}" until ${GAME_LABEL[game]} starts.`;
      return { label: 'Connected', tone: 'success', detail };
    }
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

/** Where to turn on activity sharing, if friends see nothing. */
export const ACTIVITY_SHARING_HINT =
  'Friends see it while the Discord desktop app shares your activity (Discord settings → Activity Privacy).';

/**
 * The one line beside the preview: what the status asks for first, then why a campaign run fills
 * it, else what the timer counts.
 */
export function presenceInsight(
  status: StatusView,
  s: DiscordPresenceSettings,
  input: PresenceInput,
): string | null {
  if (status.detail) return status.detail;
  if (!s.enabled) return null;
  if (s.show.campaignRun && input.campaign) {
    return 'A campaign run fills the presence, its clock the timer; your lines come back after it.';
  }
  switch (s.show.timer) {
    case 'zone':
      return 'The timer counts your time in this zone. Pick Session to count from when UberExile started.';
    case 'session':
      return 'The timer counts from when UberExile started. Pick Zone to count your time in each zone.';
    default:
      return ACTIVITY_SHARING_HINT;
  }
}
