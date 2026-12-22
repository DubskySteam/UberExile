// Scales its content down (never up) to the width it gets, keeping the height in step: the widget
// preview on the Overlays page is narrower than the widget over the game.
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

export function FitWidth({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    // offsetWidth and offsetHeight ignore the transform, so they stay the widget's own size.
    const measure = () => {
      const scale = Math.min(1, o.clientWidth / Math.max(1, i.offsetWidth));
      setFit({ scale, height: i.offsetHeight * scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(o);
    observer.observe(i);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={outer}
      className="min-w-0 overflow-hidden"
      style={{ height: fit.height || undefined }}
    >
      <div
        ref={inner}
        className="w-max origin-top-left"
        style={{ transform: `scale(${fit.scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
