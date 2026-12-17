// Link buttons under the presence. Discord opens the link for whoever clicks the button.
import { PRESENCE_LINK_SITES, type PresenceOwnButton } from './fields';

export interface PresenceButton {
  label: string;
  url: string;
}

/** Discord's limits for a button (not confirmed); the Rust side checks the same. */
export const PRESENCE_BUTTON_LABEL_MAX = 32;
export const PRESENCE_BUTTON_URL_MAX = 512;

/**
 * An https link Discord will take: a host with a dot, printable ASCII only (pasted links are
 * percent-encoded), so the length in characters is the length in bytes the Rust side checks.
 */
export function isPresenceUrl(url: string): boolean {
  return (
    url.length <= PRESENCE_BUTTON_URL_MAX &&
    /^https:\/\/[\x21-\x2e\x30-\x7e]+\.[\x21-\x2e\x30-\x7e]+(\/[\x21-\x7e]*)?$/.test(url)
  );
}

/** The label as sent, or null when Discord would reject it. */
export function fitButtonLabel(label: string): string | null {
  const text = label.trim();
  return text !== '' && Array.from(text).length <= PRESENCE_BUTTON_LABEL_MAX ? text : null;
}

/** The player's own button, or null while it is off or not filled in right. */
export function ownPresenceButton(b: PresenceOwnButton): PresenceButton | null {
  if (!b.enabled) return null;
  const label = fitButtonLabel(b.label.trim() || PRESENCE_LINK_SITES[b.site].label);
  const url = b.url.trim();
  return label && isPresenceUrl(url) ? { label, url } : null;
}
