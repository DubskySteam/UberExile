// Measures widget frames (ResizeObserver) and reports their rects to Rust as hit-regions
// (× devicePixelRatio, deduplicated, coalesced per animation frame).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { commands, errorMessage, type HitRegion } from '@/core/ipc';
import { type Size, sameRegions, toHitRegions } from '@/core/widgets';

function sendRegions(regions: HitRegion[]) {
  commands
    .overlaySetHitRegions(regions)
    .catch((e) => console.error(`overlay: hit-regions failed: ${errorMessage(e)}`));
}

const readViewport = (): Size => ({ width: window.innerWidth, height: window.innerHeight });

export function useViewport(): Size {
  const [size, setSize] = useState(readViewport);
  useEffect(() => {
    const onResize = () => setSize(readViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

/** `fullWindow` (edit mode): the whole overlay captures the mouse. */
export function useWidgetFrames(fullWindow = false) {
  const full = useRef(fullWindow);
  full.current = fullWindow;
  const elements = useRef(new Map<string, HTMLElement>());
  /** Frames that are measured but never become hit-regions (passThrough widgets). */
  const noHit = useRef(new Set<string>());
  const last = useRef<HitRegion[] | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const [sizes, setSizes] = useState<Record<string, Size>>({});

  // setTimeout, not requestAnimationFrame: rAF never fires while the webview considers the
  // (initially hidden) overlay page invisible, which would silently drop every report.
  const report = useCallback(() => {
    if (pending.current !== null) return;
    pending.current = setTimeout(() => {
      pending.current = null;
      const rects = full.current
        ? [{ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }]
        : [...elements.current]
            .filter(([key]) => !noHit.current.has(key))
            .map(([, el]) => el.getBoundingClientRect());
      const regions = toHitRegions(rects, window.devicePixelRatio);
      if (last.current && sameRegions(last.current, regions)) return;
      last.current = regions;
      sendRegions(regions);
    }, 0);
  }, []);

  // Created in the effect so a StrictMode/HMR remount gets a live observer and fresh state.
  useEffect(() => {
    const ro = new ResizeObserver((entries) => {
      setSizes((prev) => {
        let next = prev;
        for (const e of entries) {
          const key = (e.target as HTMLElement).dataset.widget;
          if (!key) continue;
          const { width, height } = e.contentRect;
          if (prev[key]?.width === width && prev[key]?.height === height) continue;
          next = next === prev ? { ...prev } : next;
          next[key] = { width, height };
        }
        return next;
      });
      report();
    });
    observer.current = ro;
    for (const el of elements.current.values()) ro.observe(el);
    report();
    return () => {
      ro.disconnect();
      observer.current = null;
      if (pending.current !== null) clearTimeout(pending.current);
      pending.current = null;
      last.current = null;
      sendRegions([]);
    };
  }, [report]);

  /** Ref callback for the frame of widget `key`; `hit: false` keeps it out of the hit-regions. */
  const frame = useCallback(
    (key: string, hit = true) =>
      (el: HTMLElement | null) => {
        if (hit) noHit.current.delete(key);
        else noHit.current.add(key);
        const prev = elements.current.get(key);
        if (prev && prev !== el) observer.current?.unobserve(prev);
        if (el) {
          elements.current.set(key, el);
          observer.current?.observe(el);
        } else {
          elements.current.delete(key);
        }
        report();
      },
    [report],
  );

  // Positions change without size changes (viewport resize, prefs): re-check after each render.
  useLayoutEffect(report);

  return { frame, sizes };
}
