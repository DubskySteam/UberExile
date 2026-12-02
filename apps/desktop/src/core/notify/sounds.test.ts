import { describe, expect, it } from 'vitest';
import { isSoundId, SOUND_IDS, SOUND_LABELS, type SoundTarget, scheduleSound } from './sounds';

/** Records every note scheduled on it, instead of making sound. */
function fakeContext() {
  const notes: { type: string; start: number; stop: number; peak: number }[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: () => {},
    linearRampToValueAtTime(v: number) {
      peaks.push(v);
    },
    exponentialRampToValueAtTime: () => {},
  });
  const peaks: number[] = [];
  const ctx = {
    currentTime: 10,
    destination: {},
    createGain: () => ({ gain: param(), connect: (n: unknown) => n }),
    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: param(),
        connect: (n: unknown) => n,
        start(t: number) {
          notes.push({ type: osc.type, start: t, stop: Number.NaN, peak: peaks.at(-1) ?? 0 });
        },
        stop(t: number) {
          const last = notes.at(-1);
          if (last) last.stop = t;
        },
      };
      return osc;
    },
  };
  return { ctx: ctx as unknown as SoundTarget, notes };
}

describe('notification sounds', () => {
  it.each([...SOUND_IDS])('%s schedules notes after now and stops them', (id) => {
    const { ctx, notes } = fakeContext();
    const n = scheduleSound(ctx, id, 0.5);
    expect(n).toBeGreaterThan(0);
    expect(notes).toHaveLength(n);
    for (const note of notes) {
      expect(note.start).toBeGreaterThanOrEqual(10);
      expect(note.stop).toBeGreaterThan(note.start);
      expect(note.peak).toBeGreaterThan(0);
      expect(note.peak).toBeLessThanOrEqual(0.3);
    }
    expect(SOUND_LABELS[id]).toBeTruthy();
  });

  it('plays nothing at volume 0 and scales with the volume', () => {
    const silent = fakeContext();
    expect(scheduleSound(silent.ctx, 'bell', 0)).toBe(0);
    const quiet = fakeContext();
    const loud = fakeContext();
    scheduleSound(quiet.ctx, 'chime', 0.2);
    scheduleSound(loud.ctx, 'chime', 1);
    expect(loud.notes[0]?.peak).toBeCloseTo((quiet.notes[0]?.peak ?? 0) * 5);
  });

  it('knows its ids', () => {
    expect(isSoundId('coins')).toBe(true);
    expect(isSoundId('airhorn')).toBe(false);
  });
});
