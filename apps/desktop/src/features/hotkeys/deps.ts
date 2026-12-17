// Real I/O for the custom command actions: stored commands in, chat out.
import type { DynamicHotkeyActions } from '@/core/hotkeys';
import { sendChat } from '@/core/input';
import {
  getFeatureSettings,
  subscribeFeatureSettings,
  updateFeatureSettings,
  useSettings,
} from '@/core/settings';
import { commandActions } from './commands';
import { withPresets } from './presets';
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

/** A new install gets the preset chat commands on their keys (only what is missing). */
export function seedPresetCommands(): void {
  const { settings, update } = useSettings.getState();
  const next = withPresets(getFeatureSettings(hotkeysSettingsOwner).commands, settings.hotkeys);
  if (!next) return;
  updateFeatureSettings(hotkeysSettingsOwner, { commands: next.commands });
  void update({ hotkeys: next.bindings }).catch((e: unknown) =>
    console.error('hotkeys: saving the preset keys failed', e),
  );
}
