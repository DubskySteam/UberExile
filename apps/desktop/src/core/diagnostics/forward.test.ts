import { expect, describe as group, it, vi } from 'vitest';
import { describe, forwardErrors, MAX_LENGTH, MAX_PER_MINUTE } from './forward';

function setup(names: string[] = []) {
  const sent: [string, string][] = [];
  const send = vi.fn(async (level: string, message: string) => {
    sent.push([level, message]);
  });
  const target = new EventTarget();
  const fakeConsole = { error: vi.fn(), warn: vi.fn() };
  const printed = { error: fakeConsole.error, warn: fakeConsole.warn };
  let clock = 0;
  const forwarder = forwardErrors({
    send,
    target,
    console: fakeConsole,
    names: () => names,
    now: () => clock,
  });
  return {
    sent,
    send,
    printed,
    target,
    console: fakeConsole as unknown as Console,
    dispose: () => forwarder.stop(),
    crash: (message: string) => forwarder.crash(message),
    tick: (ms: number) => {
      clock += ms;
    },
  };
}

function rejection(reason: unknown): Event {
  return Object.assign(new Event('unhandledrejection'), { reason });
}

group('forwardErrors', () => {
  it('forwards an unhandled rejection, scrubbed', () => {
    const t = setup(['MyChar']);
    t.target.dispatchEvent(rejection(new Error('MyChar: read C:\\Users\\Alice\\x.json failed')));
    expect(t.sent).toHaveLength(1);
    const [level, message] = t.sent[0] ?? [];
    expect(level).toBe('crash');
    expect(message).toMatch(
      /^unhandled rejection: Error: <player>: read C:\\Users\\<user>\\x\.json/,
    );
  });

  it('forwards uncaught errors with their source location', () => {
    const t = setup();
    const event = Object.assign(new Event('error'), {
      error: 'boom',
      message: 'boom',
      filename: 'app.js',
      lineno: 3,
      colno: 7,
    });
    t.target.dispatchEvent(event);
    expect(t.sent).toEqual([['crash', 'uncaught: boom (app.js:3:7)']]);
  });

  it('logs what the content security policy blocked', () => {
    const t = setup();
    const event = Object.assign(new Event('securitypolicyviolation'), {
      effectiveDirective: 'img-src',
      blockedURI: 'blob',
    });
    t.target.dispatchEvent(event);
    expect(t.sent).toEqual([['error', 'blocked by the content security policy (img-src): blob']]);
    t.dispose();
    t.target.dispatchEvent(event);
    expect(t.sent).toHaveLength(1);
  });

  it('forwards console.error and console.warn and still prints them', () => {
    const t = setup();
    t.console.error('hotkey action failed:', { id: 'price' });
    t.console.warn('slow');
    expect(t.sent).toEqual([
      ['error', 'hotkey action failed: {"id":"price"}'],
      ['warn', 'slow'],
    ]);
    expect(t.printed.error).toHaveBeenCalledWith('hotkey action failed:', { id: 'price' });
    expect(t.printed.warn).toHaveBeenCalledWith('slow');
  });

  it('cuts long lines before sending', () => {
    const t = setup();
    t.console.error('x'.repeat(MAX_LENGTH * 3));
    const [, message = ''] = t.sent[0] ?? [];
    expect(message).toBe(`${'x'.repeat(MAX_LENGTH)}… (cut)`);
  });

  it('caps the lines per minute', () => {
    const t = setup();
    for (let i = 0; i < MAX_PER_MINUTE + 5; i++) t.console.error(`e${i}`);
    expect(t.sent).toHaveLength(MAX_PER_MINUTE);
    t.tick(60_000);
    t.console.error('later');
    expect(t.sent.at(-1)).toEqual(['error', 'later']);
  });

  it('prints and sends a crash from an error boundary, scrubbed, without sending it twice', () => {
    const t = setup(['MyChar']);
    t.crash('page "x" crashed: MyChar broke');
    expect(t.printed.error).toHaveBeenCalledWith('page "x" crashed: MyChar broke');
    expect(t.sent).toEqual([['crash', 'page "x" crashed: <player> broke']]);
  });

  it('survives a failing send and puts everything back on dispose', () => {
    const t = setup();
    t.send.mockImplementationOnce(() => Promise.reject(new Error('ipc down')));
    expect(() => t.console.error('first')).not.toThrow();
    const patched = t.console.error;
    t.dispose();
    expect(t.console.error).not.toBe(patched);
    t.console.error('after dispose');
    t.target.dispatchEvent(rejection('after dispose'));
    expect(t.sent.map(([, m]) => m)).not.toContain('after dispose');
  });
});

group('describe', () => {
  it('turns anything into one line', () => {
    expect(describe('text')).toBe('text');
    expect(describe(undefined)).toBe('undefined');
    expect(describe({ a: 1 })).toBe('{"a":1}');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(describe(circular)).toBe('[object Object]');
    expect(describe(new Error('x'))).toContain('Error: x');
  });
});
