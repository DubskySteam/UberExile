// Chat command builders. Every command is a fixed template plus validated values, so each call
// produces exactly one single-line command.

/** Same limit the Rust `game_send_chat` enforces. */
export const MAX_CHAT_LENGTH = 300;

/** A validated single-line chat command. Only the builders below create one. */
export type ChatCommand = string & { readonly __brand: 'ChatCommand' };

export class ChatCommandError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChatCommandError';
  }
}

// ASCII letters and underscore. The length limits aren't known, so they aren't checked.
const NAME_RE = /^[A-Za-z_]+$/;
/** Control characters and Unicode line/paragraph separators would split or alter the line. */
function hasControlChar(text: string): boolean {
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    if (c < 0x20 || (c >= 0x7f && c <= 0x9f) || c === 0x2028 || c === 0x2029) return true;
  }
  return false;
}

export function isValidCharacterName(name: string): boolean {
  return NAME_RE.test(name);
}

function checkName(name: string): string {
  if (!isValidCharacterName(name)) throw new ChatCommandError(`invalid character name: "${name}"`);
  return name;
}

function finish(text: string): ChatCommand {
  if (text.length > MAX_CHAT_LENGTH)
    throw new ChatCommandError(`chat command longer than ${MAX_CHAT_LENGTH} characters`);
  return text as ChatCommand;
}

export function invite(name: string): ChatCommand {
  return finish(`/invite ${checkName(name)}`);
}

export function kick(name: string): ChatCommand {
  return finish(`/kick ${checkName(name)}`);
}

export function tradeWith(name: string): ChatCommand {
  return finish(`/tradewith ${checkName(name)}`);
}

/** Own hideout without a name, otherwise that player's hideout. */
export function hideout(name?: string): ChatCommand {
  return finish(name === undefined ? '/hideout' : `/hideout ${checkName(name)}`);
}

export function whisper(name: string, text: string): ChatCommand {
  const message = text.trim();
  if (message.length === 0) throw new ChatCommandError('whisper text is empty');
  if (hasControlChar(message))
    throw new ChatCommandError('whisper text must be a single line without control characters');
  return finish(`@${checkName(name)} ${message}`);
}

// User-defined single commands (`/hideout`, `@name thanks`).

/** Presets whose effect is described by community sources (not all checked in game). */
export const CUSTOM_COMMAND_PRESETS: readonly { label: string; command: string }[] = [
  { label: 'Hideout', command: '/hideout' },
  { label: 'Log out to character select', command: '/exit' },
  { label: 'Menagerie', command: '/menagerie' },
  { label: 'Delve (Azurite Mine)', command: '/delve' },
];

/** Chat channel prefixes. `@Name` whispers are handled separately. */
export const CHAT_CHANNELS: readonly { prefix: string; name: string }[] = [
  { prefix: '#', name: 'global' },
  { prefix: '%', name: 'party' },
  { prefix: '$', name: 'trade' },
  { prefix: '&', name: 'guild' },
];
const CHANNEL_HINT = CHAT_CHANNELS.map((c) => `${c.prefix} ${c.name}`).join(', ');

/** Why `text` can't be a custom command, or null if it is one valid single command. */
export function customCommandProblem(text: string): string | null {
  const cmd = text.trim();
  if (cmd.length === 0) return 'Enter a command.';
  if (hasControlChar(cmd)) return 'One line only: no line breaks or control characters.';
  const channel = CHAT_CHANNELS.find((c) => cmd.startsWith(c.prefix));
  if (!cmd.startsWith('/') && !cmd.startsWith('@') && !channel)
    return `Start with / (a command), @ (a whisper) or a channel: ${CHANNEL_HINT}.`;
  // It's unknown whether the game chains commands with `;`, so it is never allowed: one command per press.
  if (cmd.includes(';')) return 'Only one command: ";" is not allowed (also not in messages).';
  if (/\s[/@]\S/.test(cmd) && (cmd.startsWith('/') || channel))
    return 'Only one command: a second / or @ command is not allowed.';
  if (channel) {
    const message = cmd.slice(channel.prefix.length).trim();
    if (message.length === 0)
      return `A ${channel.name} message needs text after ${channel.prefix}.`;
    if (/^[/@#%$&]/.test(message))
      return `Only one command: a ${channel.name} message can't start with another prefix.`;
  }
  if (cmd.startsWith('/') && !/^\/[A-Za-z]+(\s|$)/.test(cmd))
    return 'Command name: letters only after /.';
  if (cmd.startsWith('@')) {
    const m = /^@(\S+)\s+\S/.exec(cmd);
    if (!m) return 'A whisper needs a name and a message: @Name message.';
    if (!isValidCharacterName(m[1] ?? '')) return 'Character names use letters and _ only.';
  }
  if (cmd.length > MAX_CHAT_LENGTH) return `At most ${MAX_CHAT_LENGTH} characters.`;
  return null;
}

/** A validated custom command; throws ChatCommandError with the reason otherwise. */
export function customCommand(text: string): ChatCommand {
  const problem = customCommandProblem(text);
  if (problem) throw new ChatCommandError(problem);
  return finish(text.trim());
}
