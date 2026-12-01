// Clipboard-watch mode: an item the user copies in game (their own Ctrl+C) is inspected
// (or priced, setting `watchAction`) automatically. Off by default. Reads the clipboard only; sends no input.
import type { GameId } from '@uberexile/domain';
import { parseItem } from '@uberexile/domain/item';
import { useGameWindow } from '@/core/game';
import { watchClipboard } from '@/core/input';
import { getFeatureSettings, subscribeFeatureSettings, useSettings } from '@/core/settings';
import { inspectorSettingsOwner } from './settings';
import { type CheckMode, inspectText, msSinceHotkeyCheck } from './store';

/** Clipboard changes this soon after a hotkey check come from that check's own copy/restore. */
export const HOTKEY_QUIET_MS = 1500;

export interface ClipboardModeDeps {
  game(): GameId;
  msSinceHotkeyCheck(): number;
  /** Setting `watchAction`: show the item, or show + price it. */
  action(): CheckMode;
  inspect(text: string, mode: CheckMode): void;
}

/** Decide what to do with copied text: inspect items, ignore everything else. */
export function handleCopiedText(text: string, deps: ClipboardModeDeps): boolean {
  if (deps.msSinceHotkeyCheck() < HOTKEY_QUIET_MS) return false;
  if (!parseItem(text, deps.game())) return false;
  deps.inspect(text, deps.action());
  return true;
}

const appDeps: ClipboardModeDeps = {
  game: () => useSettings.getState().settings.game,
  msSinceHotkeyCheck,
  action: () => getFeatureSettings(inspectorSettingsOwner).watchAction,
  inspect: (text, mode) => void inspectText(text, mode),
};

/** Starts/stops the watcher with the setting. Polls only while the game is focused. Returns a disposer. */
export function startClipboardMode(): () => void {
  let stopWatch: (() => void) | null = null;
  const apply = (on: boolean) => {
    if (on && !stopWatch) {
      stopWatch = watchClipboard((text) => handleCopiedText(text, appDeps), {
        active: () => useGameWindow.getState().state === 'focused',
      });
    } else if (!on && stopWatch) {
      stopWatch();
      stopWatch = null;
    }
  };
  apply(getFeatureSettings(inspectorSettingsOwner).watchClipboard);
  const offSettings = subscribeFeatureSettings(inspectorSettingsOwner, (s) =>
    apply(s.watchClipboard),
  );
  return () => {
    offSettings();
    apply(false);
  };
}
