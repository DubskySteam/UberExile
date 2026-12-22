// Main window only. Hotkey wiring: built-in + feature actions, user overrides from app settings.
// Rust registers the keys only while the game or overlay is in front (services/hotkeys.rs).
import { create } from 'zustand';
import { commands, errorMessage, events } from '@/core/ipc';
import { useSettings } from '@/core/settings';
import { createHotkeyManager, type HotkeyBackend } from './manager';
import {
  collectHotkeyActions,
  type HotkeyAction,
  type HotkeySource,
  resolveHotkeys,
  sourcesFor,
} from './resolve';

export { normalizeAccelerator } from './accelerator';
export * from './edit';
export {
  DEFAULT_ESCAPE_DEPS,
  type EscapeHoldDeps,
  holdEscapeWhileOpen,
} from './escape-hold';
export { holdKey, registerDevHotkey } from './hold-key';
export { createHotkeyManager, type HotkeyBackend, type HotkeyManager } from './manager';
export * from './record';
export * from './resolve';
export type { DynamicHotkeyActions, HotkeyActionDefinition } from './types';

export const TOGGLE_OVERLAY_ACTION = 'app.toggle-overlay';

export interface HotkeyCatalog {
  /** Every bindable action (built-in + features), as registered by startHotkeys. */
  actions: HotkeyAction[];
  /** Group id (`app` or a feature id) → heading. */
  groups: Record<string, string>;
  /** Group id → its tool's icon, where it has one. */
  icons: Record<string, NonNullable<HotkeySource['icon']>>;
}

/** Read by the binding editor; features can't import the registry, so core publishes it. */
export const useHotkeyCatalog = create<HotkeyCatalog>(() => ({
  actions: [],
  groups: {},
  icons: {},
}));

/** `item-inspector.price-check` → `item-inspector`. */
export const actionGroup = (actionId: string) => actionId.slice(0, actionId.indexOf('.'));

type AcceleratorEvent = typeof events.hotkeyPressed | typeof events.hotkeyReleased;

/** Listens to a hotkey event; the disposer also works before `listen` resolved. */
function listenAccelerator(event: AcceleratorEvent, handler: (accelerator: string) => void) {
  let off: (() => void) | null = null;
  let stopped = false;
  event
    .listen(({ payload }) => handler(payload.accelerator))
    .then((unlisten) => {
      if (stopped) unlisten();
      else off = unlisten;
    })
    .catch((e: unknown) => console.error(`hotkeys: listen failed: ${errorMessage(e)}`));
  return () => {
    stopped = true;
    off?.();
  };
}

const tauriBackend: HotkeyBackend = {
  setAccelerators: (accelerators) => commands.hotkeysSetBindings(accelerators),
  onPressed: (handler) => listenAccelerator(events.hotkeyPressed, handler),
  onReleased: (handler) => listenAccelerator(events.hotkeyReleased, handler),
};

/** Main window only. Re-resolves on settings changes; returns a disposer. */
export function startHotkeys(features: readonly HotkeySource[]): () => void {
  const manager = createHotkeyManager(tauriBackend, {
    onError: (message, e) => console.error(e == null ? message : `${message}: ${errorMessage(e)}`),
  });

  const apply = () => {
    const { overlayHotkey, hotkeys, game } = useSettings.getState().settings;
    // Features that don't support the current game neither register nor list their actions.
    const active = sourcesFor(features, game);
    const builtIns: HotkeyAction[] = [
      {
        id: TOGGLE_OVERLAY_ACTION,
        title: 'Toggle overlay',
        defaultBinding: overlayHotkey,
        sendsGameInput: false,
        run: () => commands.overlayToggle().then(() => {}),
      },
    ];
    const actions = collectHotkeyActions(builtIns, active);
    const groups: Record<string, string> = { app: 'App' };
    const icons: HotkeyCatalog['icons'] = {};
    for (const f of active) {
      if (!f.hotkeyActions && !f.dynamicHotkeyActions) continue;
      groups[f.id] = f.title ?? f.id;
      if (f.icon) icons[f.id] = f.icon;
    }
    useHotkeyCatalog.setState({ actions, groups, icons });
    const { bindings, conflicts, invalid } = resolveHotkeys(actions, hotkeys);
    for (const c of conflicts) {
      console.warn(`hotkey "${c.key}" is bound to ${c.actionIds.join(', ')}; ${c.winner} wins`);
    }
    for (const i of invalid) console.warn(`invalid hotkey "${i.accelerator}" for ${i.actionId}`);
    void manager.setBindings(bindings);
  };

  apply();
  const offSettings = useSettings.subscribe((s, prev) => {
    const a = s.settings;
    const b = prev.settings;
    if (a.overlayHotkey !== b.overlayHotkey || a.hotkeys !== b.hotkeys || a.game !== b.game)
      apply();
  });
  // Runtime actions (e.g. custom chat commands) re-resolve when they change.
  const offDynamic = features.flatMap((f) =>
    f.dynamicHotkeyActions ? [f.dynamicHotkeyActions.subscribe(apply)] : [],
  );

  return () => {
    offSettings();
    for (const off of offDynamic) off();
    void manager.dispose();
  };
}
