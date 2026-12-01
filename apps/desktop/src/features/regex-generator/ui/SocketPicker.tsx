import { Fragment } from 'react';
import { Button, cn } from '@/shared/ui';
import {
  addSocket,
  chainOf,
  MAX_CHAIN,
  removeSocketAt,
  SOCKET_COLOURS,
  type SocketColour,
} from '../selection';

const FILL: Record<SocketColour, string> = {
  r: 'bg-socket-r',
  g: 'bg-socket-g',
  b: 'bg-socket-b',
  w: 'bg-socket-w',
};
const NAME: Record<SocketColour, string> = { r: 'Red', g: 'Green', b: 'Blue', w: 'White' };

export function Socket({ colour, size = 'md' }: { colour: SocketColour; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cn(
        'inline-block rounded-full border-2 border-black/40 shadow-inner',
        size === 'md' ? 'size-7' : 'size-3.5',
        FILL[colour],
      )}
    />
  );
}

/** A row of linked sockets: `n` neutral sockets joined by links (icon for the link-count buttons). */
export function LinkIcon({ n }: { n: number }) {
  return (
    <span className="flex items-center">
      {Array.from({ length: n }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static decorative icon
        <Fragment key={i}>
          {i > 0 && <span className="h-0.5 w-1.5 bg-current opacity-70" />}
          <span className="size-2 rounded-full border border-current" />
        </Fragment>
      ))}
    </span>
  );
}

/**
 * Builds a linked colour chain by clicking coloured sockets. Click a socket in the chain to
 * remove it. Stored as a string like `rgb`.
 */
export function SocketPicker({
  colours,
  onChange,
}: {
  colours: string;
  onChange: (next: string) => void;
}) {
  const chain = chainOf(colours);
  const full = chain.length >= MAX_CHAIN;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {SOCKET_COLOURS.map((c) => (
          <button
            key={c}
            type="button"
            title={`Add ${NAME[c]} socket`}
            aria-label={`Add ${NAME[c]} socket`}
            disabled={full}
            onClick={() => onChange(addSocket(colours, c))}
            className="rounded-full transition hover:scale-110 active:scale-95 disabled:opacity-40 disabled:hover:scale-100"
          >
            <Socket colour={c} />
          </button>
        ))}
        <Button className="px-2 py-1" onClick={() => onChange('rgb')} title="Chromatic orb recipe">
          <Socket colour="r" size="sm" />
          <Socket colour="g" size="sm" />
          <Socket colour="b" size="sm" />
          Chromatic
        </Button>
        {chain.length > 0 && (
          <Button className="px-2 py-1" onClick={() => onChange('')}>
            Clear
          </Button>
        )}
      </div>
      <div className="flex min-h-10 items-center rounded-md border border-dashed border-border px-3 py-1.5">
        {chain.length === 0 ? (
          <span className="text-xs text-muted">
            Click colours above to build a linked group (2-4).
          </span>
        ) : (
          chain.map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: chain positions are the identity
            <Fragment key={i}>
              {i > 0 && <span className="h-1 w-4 rounded bg-accent/70" />}
              <button
                type="button"
                title="Remove"
                aria-label={`Remove ${NAME[c]} socket ${i + 1}`}
                onClick={() => onChange(removeSocketAt(colours, i))}
                className="rounded-full transition hover:opacity-60 motion-safe:animate-pop"
              >
                <Socket colour={c} />
              </button>
            </Fragment>
          ))
        )}
        {chain.length === 1 && (
          <span className="ml-3 text-xs text-muted">add at least one more</span>
        )}
      </div>
    </div>
  );
}
