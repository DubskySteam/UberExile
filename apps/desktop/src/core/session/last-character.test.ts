import { createSession, type SessionState } from '@uberexile/domain/session';
import { describe, expect, it, vi } from 'vitest';
import {
  createLastCharacterStore,
  displayedCharacter,
  type LastCharacters,
  rememberCharacter,
  sanitizeLastCharacters,
  startLastCharacterMemory,
} from './last-character';

vi.mock('@/core/storage', async () => ({
  createPersistedStore: (await import('@/core/storage/persisted-store')).createPersistedStore,
}));

const witch = { name: 'Exile', characterClass: 'Witch', level: 92 };

describe('last character per game', () => {
  it('keeps valid entries for known games only', () => {
    expect(
      sanitizeLastCharacters({
        poe1: { ...witch, seenAt: 1 },
        poe2: { name: '', characterClass: null, level: null, seenAt: 1 },
        poe3: { ...witch, seenAt: 1 },
      }),
    ).toEqual({ poe1: { ...witch, seenAt: 1 } });
    expect(sanitizeLastCharacters('junk')).toEqual({});
  });

  it('remembers a new or changed character, and leaves equal ones untouched', () => {
    const once = rememberCharacter({}, 'poe2', witch, 5);
    expect(once).toEqual({ poe2: { ...witch, seenAt: 5 } });
    expect(rememberCharacter(once, 'poe2', witch, 9)).toBe(once);
    expect(rememberCharacter(once, 'poe2', null, 9)).toBe(once);
    expect(rememberCharacter(once, 'poe2', { ...witch, level: 93 }, 9).poe2?.level).toBe(93);
  });

  it("shows this session's character first, else the stored one with when it was seen", () => {
    const stored: LastCharacters = { poe1: { ...witch, seenAt: 7 } };
    const fresh = createSession(0);
    expect(displayedCharacter(fresh, stored, 'poe1')).toEqual({ character: witch, seenAt: 7 });
    expect(displayedCharacter(fresh, stored, 'poe2')).toBeNull();
    const live = { ...fresh, character: { ...witch, level: 95 } };
    expect(displayedCharacter(live, stored, 'poe1')).toEqual({
      character: { ...witch, level: 95 },
      seenAt: null,
    });
  });

  it('loads the stored characters and saves only when the character changes', async () => {
    let disk: unknown = { poe1: { ...witch, seenAt: 1 } };
    const write = vi.fn(async (v: LastCharacters) => {
      disk = v;
    });
    const store = createLastCharacterStore({ read: async () => disk, write });
    let session: SessionState = createSession(0);
    let notify = () => {};
    const stop = startLastCharacterMemory(
      {
        game: () => 'poe1',
        session: () => session,
        onSessionChange: (l) => {
          notify = l;
          return () => {};
        },
        now: () => 50,
      },
      store,
    );
    await vi.waitFor(() => expect(store.useStore.getState().loaded).toBe(true));
    expect(store.useStore.getState().value.poe1?.name).toBe('Exile');

    notify(); // a zone change: no character yet
    session = { ...session, character: { ...witch, level: 93 } };
    notify();
    notify(); // same character again
    stop();
    expect(write).toHaveBeenCalledTimes(1);
    expect(disk).toEqual({ poe1: { ...witch, level: 93, seenAt: 50 } });
  });
});
