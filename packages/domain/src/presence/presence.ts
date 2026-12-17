// Discord Rich Presence text from the play session.
import { GAME_LABEL, type GameId } from '../game';
import { isHardcoreLeague, isRuthlessLeague, stripHardcorePrefix } from '../market';
import type { SessionState } from '../session';

export type PresenceTimer = 'zone' | 'session' | 'off';

/** `full` "Hardcore Covens" · `short` "Covens HC" · `mode` "HC" */
export type LeagueStyle = 'full' | 'short' | 'mode';

/** What the presence shows (user settings). */
export interface PresenceFields {
  zone: boolean;
  areaLevel: boolean;
  /** Class + level. */
  character: boolean;
  /** Off by default: presence is public to everyone who can see the Discord profile. */
  characterName: boolean;
  league: boolean;
  leagueStyle: LeagueStyle;
  /** User says they play SSF: SSF leagues are not in the trade league list we select from. */
  ssf: boolean;
  deaths: boolean;
  timer: PresenceTimer;
  /** A button under the presence that opens the app's website. */
  websiteButton: boolean;
}

export const DEFAULT_PRESENCE_FIELDS: PresenceFields = {
  zone: true,
  areaLevel: true,
  character: true,
  characterName: false,
  league: true,
  leagueStyle: 'full',
  ssf: false,
  deaths: false,
  timer: 'zone',
  websiteButton: true,
};

/** Trade league id (+ SSF flag) as shown in the presence. */
export function formatLeague(league: string, style: LeagueStyle, ssf: boolean): string {
  if (style === 'full') return ssf ? `SSF ${league}` : league;
  const tags = [isHardcoreLeague(league) ? 'HC' : '', ssf ? 'SSF' : ''].filter(Boolean);
  if (style === 'mode') {
    const ruthless = isRuthlessLeague(league) ? 'Ruthless' : '';
    return [ruthless, ...tags].filter(Boolean).join(' ') || 'SC';
  }
  // Permanent "Hardcore" has no name left after the prefix: it is Standard's HC twin.
  const name = stripHardcorePrefix(league) || 'Standard';
  return [name, ...tags].join(' ');
}

export interface PresenceInput {
  session: SessionState;
  league: string | null;
}

/** A link button under the presence. Discord opens `url` for whoever clicks it. */
export interface PresenceButton {
  label: string;
  url: string;
}

/** The app's own parts of the presence. */
export interface PresenceApp {
  /** Hover text of the app's mark (e.g. its project page). */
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
/** Discord's limit for a button label (not confirmed). */
export const PRESENCE_BUTTON_LABEL_MAX = 32;
/** First line while the game is closed and the player still wants a presence. */
export const PRESENCE_IDLE_TEXT = 'Not in game';
/** Art asset keys uploaded to the Discord application: the game's logo, large. */
export const PRESENCE_GAME_IMAGE: Record<GameId, string> = { poe1: 'poe_logo', poe2: 'poe2_logo' };
/** The app's own mark, as the small corner image. */
export const PRESENCE_APP_IMAGE = 'logo';

/** Trims, drops too-short text and truncates by code point (never splits an emoji). */
export function fitPresenceText(text: string): string | null {
  const chars = Array.from(text.trim());
  if (chars.length < PRESENCE_TEXT_MIN) return null;
  if (chars.length <= PRESENCE_TEXT_MAX) return chars.join('');
  return `${chars.slice(0, PRESENCE_TEXT_MAX - 1).join('')}…`;
}

function detailsLine(session: SessionState, f: PresenceFields, game: GameId): string {
  const zone = session.zone;
  if (!f.zone || !zone) return GAME_LABEL[game];
  const showLevel =
    f.areaLevel && zone.areaLevel !== null && zone.kind !== 'town' && zone.kind !== 'hideout';
  return showLevel ? `${zone.name} (Lvl ${zone.areaLevel})` : zone.name;
}

function characterPart(session: SessionState, f: PresenceFields): string {
  const c = session.character;
  if (!c) return '';
  const stats = f.character
    ? [c.characterClass, c.level !== null ? `Lv ${c.level}` : null].filter(Boolean).join(' ')
    : '';
  if (!f.characterName) return stats;
  return stats ? `${c.name} (${stats})` : c.name;
}

function stateLine(input: PresenceInput, f: PresenceFields): string {
  const { session, league } = input;
  const parts = [
    characterPart(session, f),
    f.league && league ? formatLeague(league, f.leagueStyle, f.ssf) : '',
    f.deaths ? `${session.deaths} ${session.deaths === 1 ? 'death' : 'deaths'}` : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

function timerStart(session: SessionState, timer: PresenceTimer): number | null {
  if (timer === 'zone') return session.zone?.enteredAt ?? null;
  if (timer === 'session') return session.startedAt;
  return null;
}

function buttons(fields: PresenceFields, app: PresenceApp): PresenceButton[] {
  const b = app.button;
  const fits =
    b && b.label.trim() !== '' && Array.from(b.label).length <= PRESENCE_BUTTON_LABEL_MAX;
  return fields.websiteButton && fits ? [b] : [];
}

/** While the game runs: the game's logo, large, with the app's mark in its corner. */
export function buildPresence(
  input: PresenceInput,
  fields: PresenceFields,
  game: GameId,
  app: PresenceApp,
): PresenceActivity {
  return {
    details: fitPresenceText(detailsLine(input.session, fields, game)),
    state: fitPresenceText(stateLine(input, fields)),
    startMs: timerStart(input.session, fields.timer),
    largeImageKey: PRESENCE_GAME_IMAGE[game],
    largeText: GAME_LABEL[game],
    smallImageKey: PRESENCE_APP_IMAGE,
    smallText: fitPresenceText(app.hoverText),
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
