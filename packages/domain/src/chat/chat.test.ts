import { describe, expect, it } from 'vitest';
import {
  ChatCommandError,
  CUSTOM_COMMAND_PRESETS,
  customCommand,
  customCommandProblem,
  hideout,
  invite,
  isValidCharacterName,
  kick,
  MAX_CHAT_LENGTH,
  tradeWith,
  whisper,
} from './index';

describe('chat builders', () => {
  it('build fixed templates', () => {
    expect(invite('Some_Exile')).toBe('/invite Some_Exile');
    expect(kick('Some_Exile')).toBe('/kick Some_Exile');
    expect(tradeWith('Some_Exile')).toBe('/tradewith Some_Exile');
    expect(hideout()).toBe('/hideout');
    expect(hideout('Some_Exile')).toBe('/hideout Some_Exile');
    expect(whisper('Some_Exile', '  hi, sold  ')).toBe('@Some_Exile hi, sold');
  });

  it.each(['', 'two words', 'Name\n/exit', 'Name;', 'Näme', 'Name1', '/exit', '@Name'])(
    'rejects invalid name %j',
    (name) => {
      expect(isValidCharacterName(name)).toBe(false);
      expect(() => invite(name)).toThrow(ChatCommandError);
      expect(() => hideout(name)).toThrow(ChatCommandError);
      expect(() => whisper(name, 'hi')).toThrow(ChatCommandError);
    },
  );

  it.each(['', '   ', 'line\nbreak', 'cr\rhere', 'tab\there', 'sep x'])(
    'rejects whisper text %j',
    (text) => {
      expect(() => whisper('Name', text)).toThrow(ChatCommandError);
    },
  );

  it('enforces the length limit', () => {
    const name = 'Name';
    const fits = 'x'.repeat(MAX_CHAT_LENGTH - name.length - 2);
    expect(whisper(name, fits)).toHaveLength(MAX_CHAT_LENGTH);
    expect(() => whisper(name, `${fits}x`)).toThrow(ChatCommandError);
  });
});

describe('custom commands', () => {
  it.each([
    '/hideout',
    '  /exit  ',
    '/hideout Some_Friend',
    '@Some_Friend thanks for the trade',
    '/menagerie',
    '#hello everyone',
    '%omw',
    '% ready for the boss',
    '$WTS 6-link, whisper me',
    '&gg guild',
    '&meet @ 5',
  ])('accepts %j', (text) => {
    expect(customCommandProblem(text)).toBeNull();
    expect(customCommand(text)).toBe(text.trim());
  });

  it.each([
    ['', /Enter/],
    ['hideout', /Start with/],
    ['/hideout; /exit', /;/],
    ['/hideout\n/exit', /One line/],
    ['/hide\rout', /One line/],
    ['/hideout /exit', /second/],
    ['/invite Bob @Bob hi', /second/],
    ['/hide-out', /letters only/],
    ['@Some_Friend', /name and a message/],
    ['@bad-name hi', /letters and _/],
    [`/hideout ${'a'.repeat(400)}`, /At most/],
    ['&', /needs text/],
    ['%   ', /needs text/],
    ['&/hideout', /another prefix/],
    ['#$WTS', /another prefix/],
    ['# @Bob hi', /Only one command/],
    ['$wts; /exit', /;/],
    ['&hi /exit', /second/],
    ['%hi\n/exit', /One line/],
    [`#${'a'.repeat(400)}`, /At most/],
    ['!hello', /channel/],
  ])('rejects %j', (text, reason) => {
    expect(customCommandProblem(text)).toMatch(reason);
    expect(() => customCommand(text)).toThrow(ChatCommandError);
  });

  it('presets are valid', () => {
    for (const p of CUSTOM_COMMAND_PRESETS) expect(customCommandProblem(p.command)).toBeNull();
  });
});
