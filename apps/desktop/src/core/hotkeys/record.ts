// Pure: a keydown (KeyboardEvent-like) → Tauri accelerator for the binding editor.
// Uses `code` (physical key), so the result doesn't depend on the keyboard layout or Shift.

export interface KeyLike {
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  /** AltGr held (Windows reports it as Ctrl+Alt). */
  altGraph?: boolean;
}

export type RecordResult =
  /** Only modifiers held so far: keep listening. `modifiers` is for display ("Ctrl+Shift+…"). */
  | { kind: 'pending'; modifiers: string }
  | { kind: 'cancel' }
  | { kind: 'ok'; accelerator: string }
  | { kind: 'rejected'; reason: string };

const MODIFIER_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
]);

/**
 * Keys that are safe without a modifier: they don't type text into the game's chat box.
 * Numpad keys are not (with NumLock on they type digits and operators).
 */
const STANDALONE = /^(F([1-9]|1\d|2[0-4])|Insert|Home|End|PageUp|PageDown|Pause)$/;

/** Named keys the global-shortcut plugin accepts as written in `KeyboardEvent.code`. */
const NAMED = new Set([
  'Space',
  'Tab',
  'Enter',
  'Backspace',
  'Delete',
  'Insert',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Backquote',
  'Minus',
  'Equal',
  'BracketLeft',
  'BracketRight',
  'Backslash',
  'Semicolon',
  'Quote',
  'Comma',
  'Period',
  'Slash',
  'Pause',
]);

/** `KeyD` → `D`, `Digit5` → `5`, `F5`, `Numpad3`, named keys as is; null = unsupported. */
export function keyName(code: string): string | null {
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter?.[1]) return letter[1];
  const digit = /^Digit(\d)$/.exec(code);
  if (digit?.[1]) return digit[1];
  if (/^F([1-9]|1\d|2[0-4])$/.test(code)) return code;
  if (/^Numpad(\d|Add|Subtract|Multiply|Divide|Decimal)$/.test(code)) return code;
  return NAMED.has(code) ? code : null;
}

function modifierPrefix(e: KeyLike): string[] {
  const mods: string[] = [];
  if (e.ctrlKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  return mods;
}

/** Turns one keydown into an accelerator, or says why not. Esc without modifiers cancels. */
export function recordKey(e: KeyLike): RecordResult {
  if (e.code === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) return { kind: 'cancel' };
  if (MODIFIER_CODES.has(e.code)) {
    const held = modifierPrefix(e);
    return { kind: 'pending', modifiers: held.length > 0 ? `${held.join('+')}+…` : '…' };
  }
  if (e.metaKey) return { kind: 'rejected', reason: 'The Windows key is reserved by Windows.' };
  if (e.altGraph)
    return { kind: 'rejected', reason: 'AltGr types characters; use Ctrl or the left Alt key.' };
  if (e.code === 'Escape')
    return { kind: 'rejected', reason: 'Esc combinations are reserved (Esc closes popups).' };
  const key = keyName(e.code);
  if (key === null) return { kind: 'rejected', reason: `The ${e.code} key is not supported.` };
  const mods = modifierPrefix(e);
  // Shift alone still types into chat (capitals), so printable keys need Ctrl or Alt.
  if (!e.ctrlKey && !e.altKey && !STANDALONE.test(e.code)) {
    return {
      kind: 'rejected',
      reason: 'Add Ctrl or Alt: this key would block typing in the game chat.',
    };
  }
  return { kind: 'ok', accelerator: [...mods, key].join('+') };
}

/** Human-readable accelerator: `CommandOrControl+Shift+D` → `Ctrl+Shift+D`. */
export function formatAccelerator(accelerator: string): string {
  return accelerator
    .split('+')
    .map((p) => p.trim())
    .map((p) =>
      /^(commandorcontrol|commandorctrl|cmdorctrl|cmdorcontrol|control)$/i.test(p) ? 'Ctrl' : p,
    )
    .join('+');
}
