import { createSession } from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import { effectiveClientId, formatElapsed, presenceTarget, statusView } from './format';
import { DEFAULT_CLIENT_ID, discordPresenceSettings } from './settings';

const defaults = discordPresenceSettings.defaults;
const input = { session: createSession(0), league: 'Standard' };
const off = { state: 'off', message: null } as const;

describe('presenceTarget', () => {
  it('null when disabled or the game is not running', () => {
    expect(presenceTarget({ ...defaults, enabled: false }, true, input, 'poe1')).toBeNull();
    expect(presenceTarget(defaults, false, input, 'poe1')).toBeNull();
  });

  it('default id unless overridden', () => {
    expect(presenceTarget(defaults, true, input, 'poe1')?.clientId).toBe(DEFAULT_CLIENT_ID);
    const own = { ...defaults, clientId: '123456789012345678' };
    expect(effectiveClientId(own)).toBe('123456789012345678');
  });
});

describe('statusView', () => {
  it.each([
    [{ ...defaults, enabled: false }, true, off, null, 'Off'],
    [defaults, false, off, null, 'Waiting for the game'],
    [defaults, true, off, null, 'Connecting'],
    [defaults, true, { state: 'connected', message: null }, null, 'Connected'],
    [defaults, true, { state: 'discordNotRunning', message: 'x' }, null, 'Discord not running'],
    [defaults, true, { state: 'error', message: 'Invalid Client ID' }, null, 'Error'],
    [defaults, true, off, 'invalid input', 'Error'],
  ] as const)('%#', (s, running, rpc, err, label) => {
    expect(statusView(s, running, rpc, err, 'poe1').label).toBe(label);
  });

  it('error detail comes from Discord', () => {
    const rpc = { state: 'error', message: 'Invalid Client ID' } as const;
    expect(statusView(defaults, true, rpc, null, 'poe1').detail).toBe('Invalid Client ID');
  });
});

describe('formatElapsed', () => {
  it.each([
    [0, '00:00'],
    [-5, '00:00'],
    [250_000, '04:10'],
    [3_723_000, '1:02:03'],
  ])('%i ms → %s', (ms, text) => {
    expect(formatElapsed(ms)).toBe(text);
  });
});
