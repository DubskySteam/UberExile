import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { openExternal } from '@/core/net/main';
import { Button, cn } from '@/shared/ui';

/**
 * One browser tab per click; URLs come from verified formats
 * (domain/market). `compact`: small button for a card header, `title` names the target.
 */
export function LinkButton({
  url,
  label,
  title,
  compact = false,
  variant,
  className,
}: {
  url: string;
  label: string;
  title?: string;
  compact?: boolean;
  variant?: 'primary' | 'ghost';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const open = () =>
    openExternal(url).then(
      () => setFailed(false),
      (e) => {
        console.error(`open ${label} failed`, e);
        setFailed(true);
      },
    );
  return (
    <>
      <Button
        variant={variant}
        className={cn(compact && 'px-2 py-1 text-xs', className)}
        title={failed ? 'Could not open the browser.' : title}
        onClick={() => void open()}
      >
        <ExternalLink className={compact ? 'size-3.5' : 'size-4'} /> {label}
      </Button>
      {failed && !compact && (
        <span className="text-sm text-danger">Could not open the browser.</span>
      )}
      {failed && compact && <span className="text-xs text-danger">Browser failed</span>}
    </>
  );
}
