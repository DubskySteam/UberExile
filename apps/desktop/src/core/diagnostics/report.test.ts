import { describe, expect, it } from 'vitest';
import { buildBugReport, MAX_URL_LENGTH } from './report';

const base = {
  repo: 'owner/app',
  version: '0.14.0',
  os: 'Windows 11 24H2 (build 26200.7462)',
  game: 'poe2' as const,
  errors: [] as string[],
};

const field = (url: string, name: string) => new URL(url).searchParams.get(name);

describe('buildBugReport', () => {
  it('fills in the bug form with version, OS and game', () => {
    const { text, url } = buildBugReport(base);
    expect(text).toBe(
      [
        'UberExile 0.14.0',
        'Windows 11 24H2 (build 26200.7462)',
        'Game: Path of Exile 2',
        '',
        'No recent errors in the app log.',
      ].join('\n'),
    );
    expect(url.startsWith('https://github.com/owner/app/issues/new?')).toBe(true);
    expect(field(url, 'template')).toBe('bug.yml');
    expect(field(url, 'version')).toBe('0.14.0');
    expect(field(url, 'game')).toBe('Path of Exile 2');
    expect(field(url, 'diagnostics')).toBe(text);
  });

  it('lists the errors, scrubbed of game text and the player names', () => {
    const { text } = buildBugReport({
      ...base,
      errors: ['[t][ERROR] @From Buyer: hi', '[t][ERROR] MyChar left at 10.0.0.5'],
      names: ['MyChar'],
    });
    expect(text).toContain('Recent errors in the app log (oldest first):');
    expect(text).toContain('[t][ERROR] @From <player>: hi');
    expect(text).toContain('[t][ERROR] <player> left at <ip>');
    expect(text).not.toMatch(/Buyer|MyChar|10\.0\.0\.5/);
  });

  it('drops the oldest errors to keep the link short enough', () => {
    const errors = Array.from({ length: 10 }, (_, i) => `[t][ERROR] e${i} ${'x'.repeat(900)}`);
    const { text, url } = buildBugReport({ ...base, errors });
    expect(url.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
    expect(text).toContain('older ones left out');
    expect(text).toContain('e9 ');
    expect(text).not.toContain('e0 ');
  });

  it('keeps the report even when no error fits', () => {
    const { text, url } = buildBugReport({ ...base, errors: [`[t][ERROR] ${'y'.repeat(10_000)}`] });
    expect(url.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
    expect(text).toContain('UberExile 0.14.0');
    expect(text).toContain('please attach the log file');
  });
});
