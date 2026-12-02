// Short notification sounds, generated with WebAudio: no audio files to ship or license.
// Each sound is a list of notes; `scheduleSound` plays them on any AudioContext-like target,
// so tests can pass a fake.

// Stored in settings: append new ids, never rename.
export const SOUND_IDS = ['chime', 'bell', 'coins', 'pop', 'fanfare', 'alert'] as const;
export type SoundId = (typeof SOUND_IDS)[number];

export const DEFAULT_SOUND: SoundId = 'chime';

export const SOUND_LABELS: Record<SoundId, string> = {
  chime: 'Chime',
  bell: 'Bell',
  coins: 'Coins',
  pop: 'Soft pop',
  fanfare: 'Fanfare',
  alert: 'Alert',
};

export const isSoundId = (v: unknown): v is SoundId =>
  typeof v === 'string' && (SOUND_IDS as readonly string[]).includes(v);

interface Note {
  /** Hz. */
  freq: number;
  /** Seconds after the sound starts. */
  at: number;
  /** Seconds until the note has faded out. */
  length: number;
  wave?: OscillatorType;
  /** Loudness relative to the volume, 0..1. */
  level?: number;
  /** Slides to this pitch over the note (Hz). */
  glideTo?: number;
}

const SOUNDS: Record<SoundId, readonly Note[]> = {
  // The original trade chime: two rising tones.
  chime: [
    { freq: 880, at: 0, length: 0.18 },
    { freq: 1320, at: 0.12, length: 0.18 },
  ],
  // One struck note with two overtones and a long ring.
  bell: [
    { freq: 660, at: 0, length: 1.2 },
    { freq: 1320, at: 0, length: 0.8, level: 0.35 },
    { freq: 1980, at: 0, length: 0.5, level: 0.2 },
  ],
  // Quick bright clinks, like coins dropping on a table.
  coins: [
    { freq: 2350, at: 0, length: 0.09, wave: 'triangle' },
    { freq: 2790, at: 0.07, length: 0.09, wave: 'triangle', level: 0.8 },
    { freq: 2500, at: 0.15, length: 0.12, wave: 'triangle', level: 0.9 },
    { freq: 3130, at: 0.21, length: 0.16, wave: 'triangle', level: 0.6 },
  ],
  // A short, low drop.
  pop: [{ freq: 620, glideTo: 280, at: 0, length: 0.12 }],
  // Three rising notes of a major chord.
  fanfare: [
    { freq: 523, at: 0, length: 0.16, wave: 'triangle' },
    { freq: 659, at: 0.13, length: 0.16, wave: 'triangle' },
    { freq: 784, at: 0.26, length: 0.4, wave: 'triangle' },
  ],
  // Two quick high-low pairs, hard to miss.
  alert: [
    { freq: 988, at: 0, length: 0.1, wave: 'square', level: 0.45 },
    { freq: 740, at: 0.12, length: 0.1, wave: 'square', level: 0.45 },
    { freq: 988, at: 0.3, length: 0.1, wave: 'square', level: 0.45 },
    { freq: 740, at: 0.42, length: 0.1, wave: 'square', level: 0.45 },
  ],
};

/** The part of AudioContext the sounds use. */
export type SoundTarget = Pick<
  BaseAudioContext,
  'currentTime' | 'destination' | 'createOscillator' | 'createGain'
>;

/** Peak gain at full volume: notifications stay well below a game's own sound. */
const PEAK = 0.3;

/** Schedules `id` at `volume` (0..1) on `ctx`; returns how many notes it scheduled. */
export function scheduleSound(ctx: SoundTarget, id: SoundId, volume: number): number {
  const vol = Math.min(1, Math.max(0, volume));
  if (vol === 0) return 0;
  const start = ctx.currentTime;
  const notes = SOUNDS[id] ?? SOUNDS[DEFAULT_SOUND];
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = start + n.at;
    osc.type = n.wave ?? 'sine';
    osc.frequency.setValueAtTime(n.freq, t);
    if (n.glideTo) osc.frequency.exponentialRampToValueAtTime(n.glideTo, t + n.length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol * PEAK * (n.level ?? 1), t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + n.length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + n.length + 0.02);
  }
  return notes.length;
}

let audio: AudioContext | null = null;

/** Plays a notification sound in the main window. `volume` 0..1; 0 plays nothing. */
export function playSound(id: SoundId, volume: number): void {
  if (volume <= 0 || typeof AudioContext === 'undefined') return;
  try {
    audio ??= new AudioContext();
    scheduleSound(audio, id, volume);
  } catch (e) {
    console.error(`attention: sound ${id} failed`, e);
  }
}
