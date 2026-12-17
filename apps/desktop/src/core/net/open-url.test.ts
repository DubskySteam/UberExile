import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/plugin-opener', () => ({ openUrl: vi.fn() }));
const { isAllowedExternalUrl } = await import('./open-url');

describe('isAllowedExternalUrl', () => {
  it('allows the PoE sites and our own repository on GitHub', () => {
    expect(isAllowedExternalUrl('https://poe.ninja/economy')).toBe(true);
    expect(isAllowedExternalUrl('https://www.pathofexile.com/trade')).toBe(true);
    expect(
      isAllowedExternalUrl('https://github.com/DubskySteam/uberexile/issues/new?template=bug.yml'),
    ).toBe(true);
  });

  it('refuses other GitHub pages, other hosts and odd URLs', () => {
    expect(isAllowedExternalUrl('https://github.com/someone/else/issues/new')).toBe(false);
    expect(isAllowedExternalUrl('https://github.com/DubskySteam/uberexile-evil/x')).toBe(false);
    expect(isAllowedExternalUrl('http://github.com/DubskySteam/uberexile/issues')).toBe(false);
    expect(isAllowedExternalUrl('https://example.com/')).toBe(false);
    expect(isAllowedExternalUrl('https://user@poe.ninja/')).toBe(false);
    expect(isAllowedExternalUrl('not a url')).toBe(false);
  });
});
