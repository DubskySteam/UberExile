// DEV-only page-fit badge: shows when the main scroll area of a feature page overflows.
// Polls once a second (dev builds only); a ResizeObserver can't see descendants outgrowing <main>.
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/shared/ui';
import { type Overflow, overflowLabel, overflowOf } from './overflow';

const POLL_MS = 1000;

export function OverflowBadge() {
  const ref = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState<Overflow | null>(null);

  useEffect(() => {
    const main = ref.current?.closest('main');
    if (!main) return;
    const check = () =>
      setOverflow((prev) => {
        const next = overflowOf(main);
        return prev?.down === next?.down && prev?.right === next?.right ? prev : next;
      });
    check();
    const timer = setInterval(check, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <span ref={ref} title="Page-fit rule: feature pages should not scroll at 1280×720">
      {overflow && <Badge tone="danger">{overflowLabel(overflow)}</Badge>}
    </span>
  );
}
