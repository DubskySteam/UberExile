// Main window: why a check is still loading, e.g. "Waiting for the Trade search limit: 8 s".
import { Hourglass } from 'lucide-react';
import { waitingText } from '@/core/net';
import { httpStatusStore } from '@/core/net/main';

/** `labels`: the lanes this check uses (TRADE_LANES / NINJA_LANES), so other traffic is not blamed. */
export function WaitingNote({ labels }: { labels: readonly string[] }) {
  const text = httpStatusStore.useStore((s) => waitingText(s, labels));
  if (!text) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-accent">
      <Hourglass className="size-4" /> {text}
    </p>
  );
}
