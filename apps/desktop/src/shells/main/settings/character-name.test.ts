import { describe, expect, it } from 'vitest';
import { characterNameError } from './character-name';

describe('characterNameError', () => {
  it('accepts empty and valid names, rejects the rest', () => {
    expect(characterNameError('')).toBeNull();
    expect(characterNameError('  My_Char ')).toBeNull();
    expect(characterNameError('My Char')).toMatch(/Not saved/);
    expect(characterNameError('Char2')).toMatch(/Not saved/);
    expect(characterNameError('/kick')).toMatch(/Not saved/);
  });
});
