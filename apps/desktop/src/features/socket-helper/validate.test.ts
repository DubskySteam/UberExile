import { describe, expect, it } from 'vitest';
import { formFromInput, type RawSocketForm, validateSocketForm } from './validate';

const form = (over: Partial<RawSocketForm> = {}): RawSocketForm => ({
  str: '100',
  dex: '',
  int: '0',
  socketCount: 6,
  red: '0',
  green: '0',
  blue: '3',
  ...over,
});

describe('validateSocketForm', () => {
  it('accepts a valid form; empty fields mean 0', () => {
    expect(validateSocketForm(form())).toEqual({
      ok: true,
      input: {
        requirements: { str: 100, dex: 0, int: 0 },
        socketCount: 6,
        desired: { red: 0, green: 0, blue: 3 },
      },
    });
  });

  it.each([
    [{ str: '-5' }, 'str'],
    [{ dex: '12.5' }, 'dex'],
    [{ int: '1000' }, 'int'],
    [{ red: 'x' }, 'red'],
    [{ socketCount: 7 }, 'socketCount'],
    [{ red: '2', green: '2', blue: '3' }, 'desired'],
  ] as const)('rejects %j (%s)', (over, field) => {
    const r = validateSocketForm(form(over));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field]).toBeTruthy();
  });

  it('round-trips through formFromInput', () => {
    const r = validateSocketForm(form());
    if (!r.ok) throw new Error('invalid');
    expect(validateSocketForm(formFromInput(r.input))).toEqual(r);
  });
});
