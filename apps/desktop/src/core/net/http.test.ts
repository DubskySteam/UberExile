import { beforeEach, describe, expect, it, vi } from 'vitest';

const { tauriFetch } = vi.hoisted(() => ({ tauriFetch: vi.fn() }));
vi.mock('@tauri-apps/plugin-http', () => ({ fetch: tauriFetch }));

import { APP_URL, buildUserAgent, httpFetch } from './http';

describe('buildUserAgent', () => {
  it('identifies the app with the project website only', () => {
    expect(APP_URL).toBe('https://uberexile.dubsky.dev');
    expect(buildUserAgent('0.1.0')).toBe(`UberExile/0.1.0 (+${APP_URL})`);
  });
});

describe('httpFetch User-Agent', () => {
  beforeEach(() => {
    tauriFetch.mockReset();
    tauriFetch.mockResolvedValue({ ok: true, status: 200, headers: { get: () => null } });
  });

  it('sends the fixed User-Agent on every request', async () => {
    await httpFetch('https://poe.ninja/api/a');
    const ua = tauriFetch.mock.calls.at(-1)?.[1]?.headers?.['User-Agent'];
    expect(ua).toMatch(/^UberExile\/\S+ \(\+https:\/\/uberexile\.dubsky\.dev\)$/);
  });
});
