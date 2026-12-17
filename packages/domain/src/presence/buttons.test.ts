import { describe, expect, it } from 'vitest';
import { fitButtonLabel, isPresenceUrl, ownPresenceButton } from './buttons';
import type { PresenceOwnButton } from './fields';

const own = (over: Partial<PresenceOwnButton> = {}): PresenceOwnButton => ({
  enabled: true,
  site: 'pobb',
  label: '',
  url: 'https://pobb.in/abc123',
  ...over,
});

describe('isPresenceUrl', () => {
  it.each<[string, boolean]>([
    ['https://pobb.in/abc123', true],
    ['https://poe.ninja/builds/x?y=1#z', true],
    ['https://example.com', true],
    ['http://pobb.in/abc', false],
    ['pobb.in/abc', false],
    ['https://localhost/x', false],
    ['https://pobb.in/a b', false],
    ['https://', false],
    ['https://pobb.in/ä', false],
    [`https://a.com/${'x'.repeat(500)}`, false],
  ])('%s → %s', (url, ok) => {
    expect(isPresenceUrl(url)).toBe(ok);
  });
});

describe('fitButtonLabel', () => {
  it('trims, and rejects empty or over-long labels', () => {
    expect(fitButtonLabel('  My build ')).toBe('My build');
    expect(fitButtonLabel(' ')).toBeNull();
    expect(fitButtonLabel('x'.repeat(33))).toBeNull();
    expect(fitButtonLabel('😀'.repeat(32))).toBe('😀'.repeat(32));
  });
});

describe('ownPresenceButton', () => {
  it('the site label when none is typed', () => {
    expect(ownPresenceButton(own())).toEqual({ label: 'My build', url: 'https://pobb.in/abc123' });
    expect(ownPresenceButton(own({ site: 'ninja' }))?.label).toBe('My character');
  });

  it('a typed label wins; the link is trimmed', () => {
    const b = ownPresenceButton(own({ label: 'RF Jugg', url: ' https://pobb.in/x ' }));
    expect(b).toEqual({ label: 'RF Jugg', url: 'https://pobb.in/x' });
  });

  it('none while off, without a link, or with nothing Discord would take', () => {
    expect(ownPresenceButton(own({ enabled: false }))).toBeNull();
    expect(ownPresenceButton(own({ url: '' }))).toBeNull();
    expect(ownPresenceButton(own({ url: 'http://pobb.in/x' }))).toBeNull();
    expect(ownPresenceButton(own({ site: 'other' }))).toBeNull();
    expect(ownPresenceButton(own({ label: 'x'.repeat(33) }))).toBeNull();
  });
});
