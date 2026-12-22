// The item's sockets as the game lays them out (two columns, snaking down), linked, coloured by
// what is wanted: reds, then greens, then blues; the rest left open.
import type { ChromaticInput } from '@uberexile/domain/sockets';
import { cn } from '@/shared/ui';
import { coloursText } from '../recent';

const SIZE = 28;
const COL = [16, 48] as const;
const COL_GAP = COL[1] - COL[0];
const ROW = 44;
const TOP = 15;
const LINK = 4;

/** Column and row of socket `i`: left to right on even rows, right to left on odd ones. */
const place = (i: number): { row: number; col: 0 | 1 } => {
  const row = Math.floor(i / 2);
  const col = row % 2 === 0 ? i % 2 : 1 - (i % 2);
  return { row, col: col === 0 ? 0 : 1 };
};

export function SocketDrawing({
  socketCount,
  desired,
}: {
  socketCount: number;
  desired: ChromaticInput['desired'];
}) {
  const tones = [
    ...Array<string>(desired.red).fill('bg-socket-r'),
    ...Array<string>(desired.green).fill('bg-socket-g'),
    ...Array<string>(desired.blue).fill('bg-socket-b'),
  ];
  const sockets = Array.from({ length: socketCount }, (_, i) => ({ ...place(i), tone: tones[i] }));
  const rows = Math.ceil(socketCount / 2);
  return (
    <div
      role="img"
      aria-label={`${socketCount} linked sockets, ${coloursText(desired)} wanted`}
      className="relative w-[92px] shrink-0 rounded-[7px] border border-border bg-bg"
      style={{ height: TOP * 2 + SIZE + (rows - 1) * ROW + 4 }}
    >
      {sockets.slice(1).map((s, i) => {
        const prev = sockets[i] ?? s;
        const across = prev.row === s.row;
        const x = COL[Math.min(prev.col, s.col) as 0 | 1];
        const y = TOP + prev.row * ROW;
        return (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: links are positional
            key={i}
            className="absolute bg-accent/50"
            style={
              across
                ? {
                    left: x + SIZE / 2,
                    top: y + SIZE / 2 - LINK / 2,
                    width: COL_GAP,
                    height: LINK,
                  }
                : {
                    left: COL[s.col] + SIZE / 2 - LINK / 2,
                    top: y + SIZE / 2,
                    width: LINK,
                    height: ROW,
                  }
            }
          />
        );
      })}
      {sockets.map((s, i) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: sockets are positional
          key={i}
          className={cn(
            'absolute rounded-full border-2 border-bg ring-1 ring-accent/40',
            s.tone ?? 'bg-panel-2',
          )}
          style={{ left: COL[s.col], top: TOP + s.row * ROW, width: SIZE, height: SIZE }}
        />
      ))}
    </div>
  );
}
