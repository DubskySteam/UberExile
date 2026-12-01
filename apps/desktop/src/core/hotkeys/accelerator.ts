// Accelerator normalisation (pure), so `ctrl+shift+d` and `Shift+CommandOrControl+D` compare equal.
// Windows-first: CommandOrControl means Ctrl. Key names are only lower-cased, not validated:
// the global-shortcut plugin rejects unknown keys at registration time.

const MODIFIERS: Record<string, string> = {
  ctrl: 'ctrl',
  control: 'ctrl',
  commandorcontrol: 'ctrl',
  commandorctrl: 'ctrl',
  cmdorctrl: 'ctrl',
  cmdorcontrol: 'ctrl',
  alt: 'alt',
  option: 'alt',
  altgr: 'altgr',
  shift: 'shift',
  super: 'super',
  meta: 'super',
  cmd: 'super',
  command: 'super',
};

const ORDER = ['ctrl', 'alt', 'altgr', 'shift', 'super'];

/** Canonical form (`ctrl+shift+d`), or null if it is not one key plus optional modifiers. */
export function normalizeAccelerator(accelerator: string): string | null {
  const parts = accelerator.split('+').map((p) => p.trim().toLowerCase());
  if (parts.some((p) => p === '')) return null;
  const mods = new Set<string>();
  let key: string | null = null;
  for (const p of parts) {
    const mod = MODIFIERS[p];
    if (mod) {
      if (mods.has(mod)) return null;
      mods.add(mod);
    } else if (key === null) {
      key = p;
    } else {
      return null;
    }
  }
  if (key === null) return null;
  return [...ORDER.filter((m) => mods.has(m)), key].join('+');
}
