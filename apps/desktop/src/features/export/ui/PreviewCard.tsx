// The answer card: the picked image as it will look, Copy image and Save as PNG, and one line
// about the data (or what the last copy or save did).
import { useEffect, useState } from 'react';
import { AnswerCard, Button, cn, Insight } from '@/shared/ui';
import type { ImageSpec } from '../image/spec';

export type Status =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'done'; text: string; path?: string }
  | { kind: 'error'; text: string };

/** A blob URL for the SVG; made and revoked in one effect, so a remount never shows a dead URL. */
function useSvgUrl(svg: string): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const next = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [svg]);
  return url;
}

export function PreviewCard({
  image,
  title,
  hint,
  width,
  height,
  status,
  onCopy,
  onSave,
  onReveal,
}: {
  image: { svg: string; spec: ImageSpec };
  title: string;
  hint: string;
  width: number;
  height: number;
  status: Status;
  onCopy(): void;
  onSave(): void;
  onReveal(path: string): void;
}) {
  const url = useSvgUrl(image.svg);
  const busy = status.kind === 'busy';
  const said = status.kind === 'done' || status.kind === 'error';
  return (
    <AnswerCard
      title={title}
      actions={<span className="text-xs text-muted">{hint}</span>}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 items-center justify-center">
        {url && (
          <img
            src={url}
            alt={`${image.spec.title} export preview`}
            className="max-h-full max-w-full rounded-md border border-border"
            style={{ aspectRatio: `${width} / ${height}` }}
          />
        )}
      </div>
      <div className="mt-3 flex shrink-0 items-center gap-2.5">
        <Button variant="primary" className="h-9" disabled={busy} onClick={onCopy}>
          Copy image
        </Button>
        <Button className="h-9" disabled={busy} onClick={onSave}>
          Save as PNG
        </Button>
        {status.kind === 'done' && status.path && (
          <Button className="h-9" onClick={() => status.path && onReveal(status.path)}>
            Show in folder
          </Button>
        )}
        <div role="status" className="ml-2 min-w-0 flex-1">
          {said ? (
            <p
              title={status.text}
              className={cn(
                'truncate text-[13px]',
                status.kind === 'error' ? 'text-danger' : 'text-soft',
              )}
            >
              {status.text}
            </p>
          ) : (
            image.spec.insight && <Insight>{image.spec.insight}</Insight>
          )}
        </div>
      </div>
    </AnswerCard>
  );
}
