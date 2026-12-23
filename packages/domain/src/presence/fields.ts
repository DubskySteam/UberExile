// What the player picks for the presence (stored in their settings).

export type PresenceTimer = 'zone' | 'session' | 'off';

/** `full` "Hardcore Covens" · `short` "Covens HC" · `mode` "HC" */
export type LeagueStyle = 'full' | 'short' | 'mode';

/** One piece of a presence line. */
export type PresencePart =
  | 'zone'
  | 'areaLevel'
  | 'characterName'
  | 'class'
  | 'level'
  | 'league'
  | 'deaths'
  /** The act of a timed campaign run and the gap to the best run. */
  | 'campaign';

/** Every part, in the order a line shows them whatever order they were added in. */
export const PRESENCE_PARTS: readonly PresencePart[] = [
  'zone',
  'areaLevel',
  'characterName',
  'class',
  'level',
  'league',
  'deaths',
  'campaign',
];

/** Which picture Discord shows large; the other one can sit in its corner. */
export type PresenceImage = 'game' | 'app';

/** Where the player's own button usually links to; only changes the hints and the default label. */
export type PresenceLinkSite = 'pobb' | 'ninja' | 'other';

export const PRESENCE_LINK_SITES: Record<
  PresenceLinkSite,
  { name: string; label: string; example: string }
> = {
  pobb: { name: 'pobb.in', label: 'My build', example: 'https://pobb.in/…' },
  ninja: { name: 'poe.ninja', label: 'My character', example: 'https://poe.ninja/…' },
  other: { name: 'Other', label: '', example: 'https://…' },
};

/** A link button the player sets up, e.g. to their build. */
export interface PresenceOwnButton {
  enabled: boolean;
  site: PresenceLinkSite;
  /** Empty = the site's label. */
  label: string;
  url: string;
}

/** What the presence shows (user settings). */
export interface PresenceFields {
  /** First line; empty = the game's name. */
  details: PresencePart[];
  /** Second line; empty = no second line. A part sits on one line only. */
  state: PresencePart[];
  leagueStyle: LeagueStyle;
  /** User says they play SSF: SSF leagues are not in the trade league list we select from. */
  ssf: boolean;
  timer: PresenceTimer;
  largeImage: PresenceImage;
  /** The other picture in the large one's corner. */
  cornerImage: boolean;
  /** A button under the presence that opens the app's website. */
  websiteButton: boolean;
  ownButton: PresenceOwnButton;
  /** While Campaign Splits has a run, the run takes the whole presence in place of the lines. */
  campaignRun: boolean;
}

// The character name is not in a line by default: presence is public to everyone who can see the
// Discord profile.
export const DEFAULT_PRESENCE_FIELDS: PresenceFields = {
  details: ['zone', 'areaLevel'],
  state: ['class', 'level', 'league'],
  leagueStyle: 'full',
  ssf: false,
  timer: 'zone',
  largeImage: 'game',
  cornerImage: true,
  websiteButton: true,
  ownButton: { enabled: false, site: 'pobb', label: '', url: '' },
  campaignRun: true,
};
