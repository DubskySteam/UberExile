// Boot screen. The markup and CSS live inline in index.html, so they paint with the very
// first frame, before any JS. This module only moves the progress bar and fades the screen out.
// Main window only (overlay.html has no #boot).

const SPLASH_ID = 'boot';
/** The logo animation takes this long; a faster start still shows it once, whole. */
export const MIN_SPLASH_MS = 900;
const FADE_MS = 250;
const FRAME_FALLBACK_MS = 100;

/** ms still to wait so the splash was visible for at least `min` ms since `start`. */
export function remainingSplashMs(start: number, now: number, min = MIN_SPLASH_MS): number {
  return Math.max(0, start + min - now);
}

const splash = (): HTMLElement | null =>
  typeof document === 'undefined' ? null : document.getElementById(SPLASH_ID);

const reducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

/** Progress 0..1 (startup steps done). */
export function setBootProgress(fraction: number): void {
  const el = splash();
  if (!el) return;
  const f = Math.min(1, Math.max(0, fraction));
  el.style.setProperty('--boot-progress', String(f));
  el.setAttribute('aria-valuenow', String(Math.round(f * 100)));
}

/** Fades the splash out once it has shown long enough (at once with reduced motion), then removes it. */
export function dismissBootSplash(): void {
  const el = splash();
  if (!el) return;
  setBootProgress(1);
  const reduce = reducedMotion();
  // performance.now() counts from navigation start, when the inline splash began to paint.
  const wait = reduce ? 0 : remainingSplashMs(0, performance.now());
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    setTimeout(() => {
      el.classList.add('boot-done');
      setTimeout(() => el.remove(), reduce ? 0 : FADE_MS);
    }, wait);
  };
  // One frame first, so React's first render is on screen under the fading splash. The timeout
  // covers a hidden/minimized window, where frames don't run.
  requestAnimationFrame(start);
  setTimeout(start, FRAME_FALLBACK_MS);
}
