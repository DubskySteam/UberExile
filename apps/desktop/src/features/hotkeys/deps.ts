// Real I/O for the custom command actions: stored commands in, chat out.
import type { DynamicHotkeyActions } from '@/core/hotkeys';
import { sendChat } from '@/core/input';
import { getFeatureSettings, subscribeFeatureSettings } from '@/core/settings';
import { commandActions } from './commands';
import { hotkeysSettingsOwner } from './settings';

/** Typing in the editor changes settings per keystroke; re-register shortcuts once it settles. */
export const COMMANDS_SETTLE_MS = 300;

export const customCommandActions: DynamicHotkeyActions = {
  get: () => commandActions(getFeatureSettings(hotkeysSettingsOwner).commands, sendChat),
  subscribe: (listener) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const off = subscribeFeatureSettings(hotkeysSettingsOwner, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(listener, COMMANDS_SETTLE_MS);
    });
    return () => {
      if (timer) clearTimeout(timer);
      off();
    };
  },
};
