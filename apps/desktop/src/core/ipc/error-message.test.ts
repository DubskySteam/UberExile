import { describe, expect, it } from 'vitest';
import { errorMessage } from './index';

describe('errorMessage', () => {
  it('reads errors, command AppErrors and strings', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage({ kind: 'Clipboard', message: 'clipboard is busy' })).toBe(
      'clipboard is busy',
    );
    expect(errorMessage('plain')).toBe('plain');
  });

  it('never shows [object Object]', () => {
    expect(errorMessage({ kind: 'Timeout' })).toBe('Timeout');
    expect(errorMessage({ code: 5 })).toBe('{"code":5}');
    expect(errorMessage({})).toBe('Unknown error');
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(errorMessage(loop)).toBe('Unknown error');
  });
});
