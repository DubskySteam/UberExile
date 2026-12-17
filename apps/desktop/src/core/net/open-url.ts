// Open a web page in the user's default browser. Only https pages on known PoE sites and the
// app's own GitHub repository (bug reports); the Tauri capability enforces the same list on the
// Rust side.
import { openUrl } from '@tauri-apps/plugin-opener';
import { PROJECT } from '@/core/project';

const ALLOWED_HOSTS = new Set(['poe.ninja', 'www.pathofexile.com']);
const REPO_PATH = `/${PROJECT.repo}/`;

export function isAllowedExternalUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.username || u.port) return false;
    if (ALLOWED_HOSTS.has(u.hostname)) return true;
    return u.hostname === 'github.com' && u.pathname.startsWith(REPO_PATH);
  } catch {
    return false;
  }
}

/** One browser tab per user click. Rejects URLs outside the allow-list. */
export async function openExternal(url: string): Promise<void> {
  if (!isAllowedExternalUrl(url)) throw new Error(`Refusing to open ${url}`);
  await openUrl(url);
}
