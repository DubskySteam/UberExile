import type { FetchLikeResponse } from '../net';

// Fakes for FetchLike-based tests.

export function getter(h: Record<string, string>) {
  const lower = Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
  return (name: string) => lower[name.toLowerCase()] ?? null;
}

export function response(status: number, headers: Record<string, string> = {}): FetchLikeResponse {
  const get = getter(headers);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get },
    json: async () => ({}),
    text: async () => '',
  };
}

export function fakeClock() {
  let t = 0;
  const sleeps: number[] = [];
  return {
    sleeps,
    advance: (ms: number) => {
      t += ms;
    },
    clock: {
      now: () => t,
      sleep: async (ms: number) => {
        sleeps.push(ms);
        t += ms;
      },
    },
  };
}
