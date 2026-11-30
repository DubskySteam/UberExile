// Getting the user's attention from the main window: taskbar flash, a short generated chime, bring to front.
// No game input, so it is safe to call from log events.
import { getCurrentWindow, UserAttentionType } from '@tauri-apps/api/window';

/** Flashes the main window's taskbar button until it is focused (no-op when already focused). */
export async function flashTaskbar(): Promise<void> {
  try {
    await getCurrentWindow().requestUserAttention(UserAttentionType.Informational);
  } catch (e) {
    console.error('attention: taskbar flash failed', e);
  }
}

let audio: AudioContext | null = null;

/** Two short tones. `volume` 0..1; 0 plays nothing. */
export function playChime(volume: number): void {
  const gainValue = Math.min(1, Math.max(0, volume));
  if (gainValue === 0 || typeof AudioContext === 'undefined') return;
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    const start = ctx.currentTime;
    for (const [i, freq] of [880, 1320].entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = start + i * 0.12;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(gainValue * 0.3, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  } catch (e) {
    console.error('attention: chime failed', e);
  }
}

/**
 * Shows, restores and focuses the main window (no game input). Windows may refuse to change the
 * foreground for a background app; then the taskbar button flashes instead.
 */
export async function bringToFront(): Promise<void> {
  try {
    const w = getCurrentWindow();
    await w.show();
    if (await w.isMinimized()) await w.unminimize();
    await w.setFocus();
    if (!(await w.isFocused())) await flashTaskbar();
  } catch (e) {
    console.error('attention: bring to front failed', e);
  }
}
