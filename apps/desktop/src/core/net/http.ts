// The app's only HTTP entry point: every request goes through the shared
// GGG-style rate limiter and carries an identifying User-Agent. Features receive `httpFetch`
// as a FetchLike and never import @tauri-apps/plugin-http or call fetch() themselves
// (`pnpm lint:boundaries` enforces this). The allowed hosts are in the Tauri capabilities.
// plugin-http 2.9 keeps a JS-set User-Agent (only fetch-spec forbidden headers are dropped).
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { createLimitedFetch, type FetchLike, type LaneStatus } from '@uberexile/domain/net';
import { PROJECT } from '@/core/project';
import { recordRequest } from './request-log';

/** Project website, identifies the app to GGG and poe.ninja. */
export const APP_URL = PROJECT.site;

/** `UberExile/<version> (+<app url>)`. Fixed: users can't add a contact. */
export function buildUserAgent(version: string): string {
  return `UberExile/${version} (+${APP_URL})`;
}

const USER_AGENT = buildUserAgent(__APP_VERSION__);

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Init = Parameters<FetchLike>[1];

function withUserAgent(init: Init): Init {
  return { ...init, headers: { 'User-Agent': USER_AGENT, ...init?.headers } };
}

const changeListeners = new Set<() => void>();

const limited = createLimitedFetch({
  fetch: (url, init) => tauriFetch(url, withUserAgent(init)),
  clock: { now: () => Date.now(), sleep },
  onChange: () => {
    for (const l of changeListeners) l();
  },
  onRequest: recordRequest,
});

export const httpFetch: FetchLike = limited;

/** Limiter lanes right now; status-store.ts hosts the synced view. */
export const httpStatus = (): LaneStatus[] => limited.status();

/** Called on every queue, wait, send and response of `httpFetch`. Returns a disposer. */
export function onHttpChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}
