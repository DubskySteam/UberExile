import type { GameId } from '@uberexile/domain';
import { glyphTestRows } from '@uberexile/domain/stash-names/glyph-test';
import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { Button, Card } from '@/shared/ui';
import { useCopy } from './useCopy';

/** Numbered rows of untested glyphs to paste into a tab name; report the numbers that don't show. */
export function GlyphTest({ game, onClose }: { game: GameId; onClose: () => void }) {
  const rows = useMemo(() => glyphTestRows(game), [game]);
  const { copy, copied, error } = useCopy();
  return (
    <Card fill title="Glyph test" actions={<Button onClick={onClose}>Back to tabs</Button>}>
      <p className="mb-3 text-sm text-muted">
        Paste each row into a tab name in game. Note every number whose symbol shows as a box, a
        blank or not at all. If a row is cut off, note the last number you can see.
      </p>
      {error && <p className="mb-2 text-xs text-danger">Copy failed: {error}</p>}
      {rows.length === 0 && <p className="text-sm text-muted">Every glyph has been checked.</p>}
      <ol className="flex flex-col gap-1">
        {rows.map((row, i) => (
          <li
            key={row.text}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)_2.5rem_auto] items-center gap-2 rounded-md px-2 py-1"
          >
            <span className="text-sm text-muted">{i + 1}</span>
            <span
              className="truncate text-base"
              title={row.items.map((it) => `${it.n}: ${it.label}`).join('\n')}
            >
              {row.text}
            </span>
            <span className="font-mono text-xs text-muted">{row.text.length}</span>
            <Button className="px-2 py-1 text-xs" onClick={() => void copy(row.text, i)}>
              {copied === i ? <Check size={12} className="motion-safe:animate-pop" /> : null}
              {copied === i ? 'Copied' : 'Copy'}
            </Button>
          </li>
        ))}
      </ol>
    </Card>
  );
}
