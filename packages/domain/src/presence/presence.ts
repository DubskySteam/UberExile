// Discord Rich Presence from the play session.
import { GAME_LABEL, type GameId } from '../game';
import type { SessionState } from '../session';
import { fitButtonLabel, ownPresenceButton, type PresenceButton } from './buttons';
import { campaignPresence } from './campaign';
import type { PresenceFields, PresenceTimer } from './fields';
import { type PresenceInput, presenceLine, uniqueParts } from './lines';

/** The app's own parts of the presence. */
export interface PresenceApp {
  /** Hover text of the app's mark. */
  hoverText: string;
  /** Shown when the `websiteButton` field is on. */
  button: PresenceButton | null;
}

/** Plain data for the Rust Discord client; `null` = line not shown. */
export interface PresenceActivity {
  details: string | null;
  state: string | null;
  /** Unix ms the "elapsed" timer counts from. */
  startMs: number | null;
  /** Discord draws `smallImageKey` as a circle on the large image's bottom-right corner. */
  largeImageKey: string;
  largeText: string;
  smallImageKey: string | null;
  /** Hover text of the small image; `null` = none. */
  smallText: string | null;
  buttons: PresenceButton[];
}

/** Discord rejects activity strings outside 2..128 characters (not confirmed). */
export const PRESENCE_TEXT_MIN = 2;
export const PRESENCE_TEXT_MAX = 128;
/** First line while the game is closed and the player still wants a presence. */
export const PRESENCE_IDLE_TEXT = 'Not in game';
/** Art asset keys uploaded to the Discord application: the game's logo. */
export const PRESENCE_GAME_IMAGE: Record<GameId, string> = { poe1: 'poe_logo', poe2: 'poe2_logo' };
/** The app's own mark. */
export const PRESENCE_APP_IMAGE = 'logo';

/** Trims, drops too-short text and truncates by code point (never splits an emoji). */
export function fitPresenceText(text: string): string | null {
  const chars = Array.from(text.trim());
  if (chars.length < PRESENCE_TEXT_MIN) return null;
  if (chars.length <= PRESENCE_TEXT_MAX) return chars.join('');
  return `${chars.slice(0, PRESENCE_TEXT_MAX - 1).join('')}…`;
}

function timerStart(session: SessionState, timer: PresenceTimer): number | null {
  if (timer === 'zone') return session.zone?.enteredAt ?? null;
  if (timer === 'session') return session.startedAt;
  return null;
}

/** Website button first, then the player's own; each only when Discord would take it. */
function buttons(fields: PresenceFields, app: PresenceApp): PresenceButton[] {
  const site = app.button;
  const siteLabel = site && fields.websiteButton ? fitButtonLabel(site.label) : null;
  const own = ownPresenceButton(fields.ownButton);
  return [siteLabel && site ? { ...site, label: siteLabel } : null, own].filter(
    (b): b is PresenceButton => b !== null,
  );
}

interface Picture {
  key: string;
  text: string | null;
}

function pictures(fields: PresenceFields, game: GameId, app: PresenceApp) {
  const gameArt: Picture = { key: PRESENCE_GAME_IMAGE[game], text: GAME_LABEL[game] };
  const appArt: Picture = { key: PRESENCE_APP_IMAGE, text: fitPresenceText(app.hoverText) };
  const [large, small] = fields.largeImage === 'app' ? [appArt, gameArt] : [gameArt, appArt];
  return {
    largeImageKey: large.key,
    largeText: large.text ?? GAME_LABEL[game],
    smallImageKey: fields.cornerImage ? small.key : null,
    smallText: fields.cornerImage ? small.text : null,
  };
}

/**
 * While the game runs: the player's lines, pictures, timer and buttons. A campaign run, when the
 * player lets it, takes the lines and the timer, and the large picture's hover.
 */
export function buildPresence(
  input: PresenceInput,
  fields: PresenceFields,
  game: GameId,
  app: PresenceApp,
): PresenceActivity {
  const run = fields.campaignRun && input.campaign ? campaignPresence(input.campaign) : null;
  if (run) {
    const art = pictures(fields, game, app);
    return {
      details: fitPresenceText(run.details) ?? GAME_LABEL[game],
      state: fitPresenceText(run.state),
      startMs: run.startMs,
      ...art,
      largeText: (run.largeText && fitPresenceText(run.largeText)) ?? art.largeText,
      buttons: buttons(fields, app),
    };
  }
  const details = uniqueParts(fields.details);
  const state = uniqueParts(fields.state).filter((p) => !details.includes(p));
  return {
    details: fitPresenceText(presenceLine(details, input, fields)) ?? GAME_LABEL[game],
    state: fitPresenceText(presenceLine(state, input, fields)),
    startMs: timerStart(input.session, fields.timer),
    ...pictures(fields, game, app),
    buttons: buttons(fields, app),
  };
}

/** While the game is closed: "Not in game" under the app's mark; no session details or timer. */
export function buildIdlePresence(
  fields: PresenceFields,
  game: GameId,
  app: PresenceApp,
): PresenceActivity {
  return {
    details: PRESENCE_IDLE_TEXT,
    state: GAME_LABEL[game],
    startMs: null,
    largeImageKey: PRESENCE_APP_IMAGE,
    largeText: fitPresenceText(app.hoverText) ?? GAME_LABEL[game],
    smallImageKey: null,
    smallText: null,
    buttons: buttons(fields, app),
  };
}
