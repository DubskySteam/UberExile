import type { LogPattern } from '../types';

// "@From <GUILD> Name: text" / "@To Name: text"
const WHISPER_RE = /^@(From|To) (?:<([^>]*)> )?([^:\s]+): (.*)$/s;

export const whisperPattern: LogPattern = {
  id: 'whisper',
  games: ['poe1', 'poe2'],
  match(message) {
    const m = WHISPER_RE.exec(message);
    if (!m) return null;
    const [, direction, guild, player = '', text = ''] = m;
    return {
      type: direction === 'From' ? 'whisper.received' : 'whisper.sent',
      player,
      guild: guild ?? null,
      text,
    };
  },
};
