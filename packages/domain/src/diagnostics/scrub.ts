/**
 * Removes personal data from text before it goes into the app log, a bug report or a crash report:
 * the Windows user name in paths, character and account names in game log lines, and IP addresses.
 * Item text and error messages stay readable. Never throws.
 */

export interface ScrubOptions {
  /** Names the player set (character or account names); each is replaced as a whole word, in any case. */
  names?: readonly string[];
}

const USER = '<user>';
const PLAYER = '<player>';
const IP = '<ip>';

// `C:\Users\<name>\…`, also with `/` or JSON-escaped `\\`. A Windows user name can hold spaces but
// none of `\ / : * ? " < > | [ ] ; , = +`, so the name runs to the next of those or the end.
const USER_PATH_RE = /([A-Za-z]:(?:\\{1,2}|\/)Users(?:\\{1,2}|\/))[^\\/:*?"<>|[\];,=+\r\n]+/gi;

// Game log lines that name a player. Character names have no spaces.
const PLAYER_LINES: readonly (readonly [RegExp, string])[] = [
  // "@From <GUILD> Name: text" / "@To Name: text" (the guild tag goes too)
  [/@(From|To) (?:<[^>]*> )?[^:\s]+:/g, `@$1 ${PLAYER}:`],
  // ": Name has joined the area." / "has left the area."
  [/(^|: )\S+ has (joined|left) the area/gm, `$1${PLAYER} has $2 the area`],
  // ": Name (Witch) is now level 92"
  [/(^|: )\S+ (\([^)]+\) is now level)/gm, `$1${PLAYER} $2`],
  // ": Name has been slain."
  [/(^|: )\S+ has been slain/gm, `$1${PLAYER} has been slain`],
];

// Octets up to 255, not part of a longer dotted number (`10.0.26200.1` is a Windows build).
const OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4_RE = new RegExp(`(?<![\\d.])(?:${OCTET}\\.){3}${OCTET}(?![\\d]|\\.\\d)`, 'g');
// Full form (8 groups) or compressed with `::`. Plain `12:34:56` times never match.
const IPV6_RE =
  /(?<![\w:])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,7}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?|::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6}))(?![\w:])/gi;

/** Longest text that gets scrubbed; the rest is cut off first, so the patterns stay cheap. */
export const MAX_SCRUB_LENGTH = 20_000;

export function scrubPersonal(text: string, options: ScrubOptions = {}): string {
  const capped =
    text.length > MAX_SCRUB_LENGTH ? `${text.slice(0, MAX_SCRUB_LENGTH)}… (cut)` : text;
  let out = capped.replace(USER_PATH_RE, `$1${USER}`);
  for (const [re, replacement] of PLAYER_LINES) out = out.replace(re, replacement);
  out = out.replace(IPV6_RE, IP).replace(IPV4_RE, IP);
  for (const name of options.names ?? []) {
    const trimmed = name.trim();
    if (trimmed.length < 2) continue;
    const word = `(?<![\\p{L}\\p{N}_])${escapeRegExp(trimmed)}(?![\\p{L}\\p{N}_])`;
    out = out.replace(new RegExp(word, 'giu'), PLAYER);
  }
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
