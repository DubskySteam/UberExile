// Open a web page in the user's default browser. Only https pages on known PoE sites;
// the Tauri capability enforces the same list on the Rust side.
import { openUrl } from '@tauri-apps/plugin-opener';

const ALLOWED_HOSTS = new Set(['poe.ninja', 'www.pathofexile.com']);

export function isAllowedExternalUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && ALLOWED_HOSTS.has(u.hostname) && !u.username && !u.port;
  } catch {
    return false;
  }
}

/** One browser tab per user click. Rejects URLs outside the allow-list. */
export async function openExternal(url: string): Promise<void> {
  if (!isAllowedExternalUrl(url)) throw new Error(`Refusing to open ${url}`);
  await openUrl(url);
}
