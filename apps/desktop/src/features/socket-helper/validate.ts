// Form text → validated ChromaticInput. Pure.
import type { ChromaticInput } from '@uberexile/domain/sockets';

export interface RawSocketForm {
  str: string;
  dex: string;
  int: string;
  socketCount: number;
  red: string;
  green: string;
  blue: string;
}

export type FormField = keyof RawSocketForm | 'desired';

export type ValidationResult =
  | { ok: true; input: ChromaticInput }
  | { ok: false; errors: Partial<Record<FormField, string>> };

function int(raw: string, min: number, max: number): number | null {
  const t = raw.trim();
  if (t === '') return 0;
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
}

export function validateSocketForm(form: RawSocketForm): ValidationResult {
  const errors: Partial<Record<FormField, string>> = {};
  const read = (field: 'str' | 'dex' | 'int' | 'red' | 'green' | 'blue', max: number) => {
    const n = int(form[field], 0, max);
    if (n === null) errors[field] = `0 to ${max}`;
    return n ?? 0;
  };
  const requirements = { str: read('str', 999), dex: read('dex', 999), int: read('int', 999) };
  const desired = { red: read('red', 6), green: read('green', 6), blue: read('blue', 6) };
  const { socketCount } = form;
  if (!Number.isInteger(socketCount) || socketCount < 1 || socketCount > 6)
    errors.socketCount = '1 to 6';
  if (desired.red + desired.green + desired.blue > socketCount) {
    errors.desired = `Wanting ${desired.red + desired.green + desired.blue} colours but the item has ${socketCount} sockets.`;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, input: { requirements, socketCount, desired } };
}

export function formFromInput(input: ChromaticInput): RawSocketForm {
  const s = (n: number) => String(n);
  return {
    str: s(input.requirements.str),
    dex: s(input.requirements.dex),
    int: s(input.requirements.int),
    socketCount: input.socketCount,
    red: s(input.desired.red),
    green: s(input.desired.green),
    blue: s(input.desired.blue),
  };
}

/**
 * The form to show once the saved input changed (Paste item, a picked recent item): null while
 * the form already holds that input, so typing on the page is never overwritten.
 */
export function formForSaved(form: RawSocketForm, saved: ChromaticInput): RawSocketForm | null {
  const checked = validateSocketForm(form);
  if (checked.ok && JSON.stringify(checked.input) === JSON.stringify(saved)) return null;
  return formFromInput(saved);
}
