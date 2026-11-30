import { describe, expect, it } from 'vitest';
import {
  countdownText,
  indicatorText,
  laneWaitText,
  periodText,
  waitingText,
  windowsText,
} from './status-format';
import { type HttpLaneView, type HttpStatusState, INITIAL_HTTP_STATUS } from './status-state';

const lane = (over: Partial<HttpLaneView> = {}): HttpLaneView => ({
  key: 'k',
  label: 'Trade search',
  level: 'idle',
  pending: 0,
  waitS: 0,
  penalty: false,
  windows: [
    { used: 0, maxHits: 5, period: 10 },
    { used: 0, maxHits: 15, period: 60 },
  ],
  recent429: false,
  ...over,
});

const state = (over: Partial<HttpStatusState>): HttpStatusState => ({
  ...INITIAL_HTTP_STATUS,
  ...over,
});

describe('http status text', () => {
  it('formats periods and countdowns', () => {
    expect([10, 60, 300, 21_600].map(periodText)).toEqual(['10 s', '1 min', '5 min', '6 h']);
    expect([8, 65, 600].map(countdownText)).toEqual(['8 s', '1:05', '10:00']);
  });

  it('maps every level to the indicator text', () => {
    expect(indicatorText(state({}))).toBe('Requests idle');
    expect(indicatorText(state({ level: 'busy', pending: 1 }))).toBe('1 request');
    expect(indicatorText(state({ level: 'busy', pending: 3 }))).toBe('3 requests');
    expect(indicatorText(state({ level: 'near' }))).toBe('Near rate limit');
    expect(indicatorText(state({ level: 'near', pending: 2 }))).toBe('Near limit · 2 running');
    expect(indicatorText(state({ level: 'cooldown', waitS: 75 }))).toBe('Cooldown 1:15');
  });

  it('lists windows with hits, else the shortest one', () => {
    expect(windowsText(lane())).toBe('0/5 per 10 s');
    const used = lane({
      windows: [
        { used: 3, maxHits: 5, period: 10 },
        { used: 4, maxHits: 15, period: 60 },
      ],
    });
    expect(windowsText(used)).toBe('3/5 per 10 s · 4/15 per 1 min');
  });

  it('explains a held-back request, optionally only for some lanes', () => {
    const s = state({
      level: 'cooldown',
      lanes: [
        lane({ level: 'cooldown', pending: 1, waitS: 8 }),
        lane({
          key: 'n',
          label: 'poe.ninja',
          level: 'cooldown',
          pending: 1,
          waitS: 3,
          penalty: true,
        }),
      ],
    });
    expect(waitingText(s)).toBe('Waiting for the Trade search limit: 8 s');
    expect(waitingText(s, ['poe.ninja'])).toBe('Waiting for the poe.ninja cooldown: 3 s');
    expect(waitingText(s, ['Trade listings'])).toBeNull();
    // A penalty with nothing queued delays nobody yet.
    expect(waitingText(state({ lanes: [lane({ level: 'cooldown', waitS: 30 })] }))).toBeNull();
  });

  it('shows the lane wait as "next in" or "cooldown", else the level word', () => {
    expect(laneWaitText(lane())).toBe('ok');
    expect(laneWaitText(lane({ level: 'busy' }))).toBe('running');
    expect(laneWaitText(lane({ level: 'near', waitS: 3 }))).toBe('next in 3 s');
    expect(laneWaitText(lane({ level: 'cooldown', waitS: 60, penalty: true }))).toBe(
      'cooldown 1:00',
    );
  });
});
