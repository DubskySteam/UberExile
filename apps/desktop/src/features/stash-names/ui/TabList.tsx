import type { GameId } from '@uberexile/domain';
import { NAME_MAX_LENGTH, nameLength } from '@uberexile/domain/stash-names';
import { Check, Copy, Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Card, cn, Input } from '@/shared/ui';
import { MAX_TAB_TEXT, MAX_TABS } from '../settings';

const COLS = 'grid grid-cols-[1.5rem_minmax(0,8rem)_minmax(0,1fr)_3.5rem_auto] items-center gap-2';

/** At most MAX_TAB_TEXT UTF-16 units (what the settings store), never splitting a character. */
function clip(text: string): string {
  let out = '';
  for (const ch of text) {
    if (out.length + ch.length > MAX_TAB_TEXT) break;
    out += ch;
  }
  return out;
}

export function TabList({
  game,
  tabs,
  names,
  next,
  copied,
  error,
  onCopy,
  onReset,
  extraActions,
  onTabsChange,
}: {
  game: GameId;
  tabs: readonly string[];
  names: readonly string[];
  /** Index of the tab "Copy next" copies; `tabs.length` when all are done. */
  next: number;
  copied: number | null;
  error: string | null;
  onCopy: (index: number) => void;
  onReset: () => void;
  /** Buttons before the progress text (the glyph test in development builds). */
  extraActions?: ReactNode;
  onTabsChange: (tabs: string[]) => void;
}) {
  const done = next >= tabs.length;
  const max = NAME_MAX_LENGTH[game];
  const setTab = (i: number, text: string) =>
    onTabsChange(tabs.map((t, j) => (j === i ? clip(text) : t)));
  return (
    <Card
      fill
      title="Tabs"
      actions={
        <div className="flex items-center gap-2">
          {extraActions}
          <span className="text-sm text-muted">
            {done ? `All ${tabs.length} copied` : `Next: tab ${next + 1} of ${tabs.length}`}
          </span>
          <Button onClick={onReset}>Start over</Button>
          <Button variant="primary" disabled={done} onClick={() => onCopy(next)}>
            <Copy size={14} />
            Copy next
          </Button>
        </div>
      }
    >
      {error && <p className="mb-2 text-xs text-danger">Copy failed: {error}</p>}
      <div
        className={cn(COLS, 'px-2 pb-1 text-[11px] tracking-wide text-muted uppercase')}
        aria-hidden="true"
      >
        <span>#</span>
        <span>Text</span>
        <span>Name</span>
        <span title="UTF-16 units, as the game most likely counts them">Len</span>
        <span />
      </div>
      <ol className="flex flex-col gap-1">
        {tabs.map((text, i) => {
          const name = names[i] ?? '';
          const len = nameLength(name);
          const over = max !== null && len > max;
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional, texts repeat
              key={i}
              className={cn(COLS, 'rounded-md px-2 py-1', i === next && 'bg-panel-2')}
            >
              <span className="text-sm text-muted">{i + 1}</span>
              <Input
                aria-label={`Text of tab ${i + 1}`}
                value={text}
                maxLength={MAX_TAB_TEXT}
                onChange={(e) => setTab(i, e.target.value)}
              />
              <span className="truncate text-base" title={name}>
                {name || <span className="text-sm text-muted">(no text)</span>}
              </span>
              <span
                className={cn(
                  'font-mono text-xs',
                  over ? 'font-semibold text-danger' : 'text-muted',
                )}
                title={
                  max === null
                    ? 'The in-game limit is not known yet'
                    : over
                      ? `Too long: the game takes at most ${max} characters`
                      : `Characters used / the game's limit of ${max}`
                }
              >
                {max === null ? len : `${len} / ${max}`}
              </span>
              <div className="flex items-center gap-1">
                <Button className="px-2 py-1 text-xs" disabled={!name} onClick={() => onCopy(i)}>
                  {copied === i ? <Check size={12} className="motion-safe:animate-pop" /> : null}
                  {copied === i ? 'Copied' : 'Copy'}
                </Button>
                <button
                  type="button"
                  aria-label={`Remove tab ${i + 1}`}
                  disabled={tabs.length <= 1}
                  onClick={() => onTabsChange(tabs.filter((_, j) => j !== i))}
                  className="rounded p-1 text-muted hover:bg-panel-2 hover:text-text disabled:opacity-30"
                >
                  <X size={14} />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      {tabs.length < MAX_TABS && (
        <button
          type="button"
          onClick={() => onTabsChange([...tabs, ''])}
          className="mt-2 inline-flex items-center gap-1 rounded-md border border-dashed border-border px-3 py-1 text-sm text-muted hover:text-text"
        >
          <Plus size={14} />
          Add tab
        </button>
      )}
    </Card>
  );
}
