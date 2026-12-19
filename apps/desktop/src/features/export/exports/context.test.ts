import { describe, expect, it } from 'vitest';
import { exportSettings } from '../settings';
import { timeWindow } from './context';
import { addDays, dayStart, daysBetween } from './format';
import { buildSession } from './session';
import { context, full, HOUR, history, NOW } from './test-context';

const blank = { from: '', to: '' };
const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();

describe('time windows', () => {
  const ctx = context();

  it('today starts at local midnight and ends now', () => {
    expect(timeWindow(ctx, 'today', blank)).toMatchObject({ from: dayStart(NOW), to: NOW + 1 });
  });

  it('7 days covers today and the six days before', () => {
    const w = timeWindow(ctx, '7d', blank);
    expect(w.from).toBe(at(2026, 12, 12));
    expect(daysBetween(w.from, w.to)).toBe(7);
  });

  it('session starts with the session', () => {
    expect(timeWindow(ctx, 'session', blank).from).toBe(ctx.session.startedAt);
  });

  it('a custom range includes its last day and is sorted', () => {
    const w = timeWindow(ctx, 'custom', { from: '2026-12-10', to: '2026-12-08' });
    expect(w).toMatchObject({ from: at(2026, 12, 8), to: at(2026, 12, 11) });
    expect(daysBetween(w.from, w.to)).toBe(3);
    expect(w.label).toBe('Dec 8 – Dec 10, 2026');
  });

  it('a blank custom range means the last 7 days', () => {
    const w = timeWindow(ctx, 'custom', blank);
    expect(w).toMatchObject({ from: at(2026, 12, 12), to: at(2026, 12, 19) });
  });

  it('league starts at the first activity in the league, trades included', () => {
    const c = full();
    const first = Math.min(
      ...c.mapHistory.runs.map((r) => r.startedAt),
      ...c.mapHistory.spans.map((s) => s.startedAt),
      ...c.trades.map((t) => t.finishedAt),
    );
    expect(timeWindow(c, 'league', blank).from).toBe(first);
  });

  it('one-day ranges count one day', () => {
    expect(daysBetween(at(2026, 12, 18), at(2026, 12, 19))).toBe(1);
  });
});

describe('addDays', () => {
  it('lands on midnight across a daylight saving change', () => {
    // Late March and late October hold the change in most zones that have one.
    for (const start of [at(2026, 3, 27, 15), at(2026, 10, 24, 15)]) {
      for (let i = 0; i < 4; i++) {
        const d = new Date(addDays(start, i));
        expect([d.getHours(), d.getMinutes()]).toEqual([0, 0]);
        expect(d.getDate()).toBe(new Date(start).getDate() + i);
      }
    }
  });
});

describe('earlier sessions', () => {
  const ctx = context({ mapHistory: history, session: { ...full().session, startedAt: NOW } });
  const settings = exportSettings.defaults.session;

  it('picks a stored session by its start', () => {
    const picked = history.spans[0]?.startedAt ?? 0;
    const spec = buildSession(ctx, { ...settings, which: 'pick', picked });
    expect(spec.subtitle[0]).toContain(new Date(picked).getHours().toString().padStart(2, '0'));
    // That session (30 to 26 hours ago) had no runs.
    expect(spec.tiles.find((t) => t.label === 'Maps')?.value).toBe('0');
  });

  it('an unknown pick shows the empty note', () => {
    expect(buildSession(ctx, { ...settings, which: 'pick', picked: NOW - 100 * HOUR }).empty).toBe(
      'No earlier session stored yet',
    );
  });
});
