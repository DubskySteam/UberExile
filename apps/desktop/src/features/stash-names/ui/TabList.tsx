import type { GameId } from '@uberexile/domain';
import { NAME_MAX_LENGTH, nameLength } from '@uberexile/domain/stash-names';
import { Check, Plus, X } from 'lucide-react';
import { Button, Card, cn, Input } from '@/shared/ui';
import { MAX_TAB_TEXT, MAX_TABS } from '../settings';

const COLS =
  'grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1.2fr)_3.5rem_auto] items-center gap-2.5';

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
  onCopy,
  onTabsChange,
}: {
  game: GameId;
  tabs: readonly string[];
  names: readonly string[];
  /** Index of the tab "Copy next" copies; `tabs.length` when all are done. */
  next: number;
  /** The tab copied a moment ago. */
  copied: number | null;
  onCopy: (index: number) => void;
  onTabsChange: (tabs: string[]) => void;
}) {
  const max = NAME_MAX_LENGTH[game];
  const setTab = (i: number, text: string) =>
    onTabsChange(tabs.map((t, j) => (j === i ? clip(text) : t)));
  return (
    <Card
      fill
      title="Tabs"
      actions={<span className="text-xs text-muted">type a name, copy, paste it in the game</span>}
    >
      <div
        className={cn(
          COLS,
          'border-b border-border px-2 pb-1.5 text-[11px] tracking-[0.1em] text-muted uppercase',
        )}
        aria-hidden="true"
      >
        <span>#</span>
        <span>Text</span>
        <span>Name</span>
        <span title="UTF-16 units, as the game most likely counts them">Len</span>
        <span />
      </div>
      <ol className="flex flex-col">
        {tabs.map((text, i) => {
          const name = names[i] ?? '';
          const len = nameLength(name);
          const over = max !== null && len > max;
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional, texts repeat
              key={i}
              className={cn(
                COLS,
                'border-b border-border/60 px-2 py-1 last:border-b-0',
                i === next && 'bg-panel-2',
              )}
            >
              <span className="text-sm text-muted">{i + 1}</span>
              <Input
                size="sm"
                aria-label={`Text of tab ${i + 1}`}
                value={text}
                maxLength={MAX_TAB_TEXT}
                onChange={(e) => setTab(i, e.target.value)}
              />
              <span className="truncate text-[13px]" title={name}>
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
                {max === null ? len : `${len}/${max}`}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  className={cn('h-7 px-2.5 text-xs', i < next && 'text-soft')}
                  disabled={!name}
                  onClick={() => onCopy(i)}
                >
                  {copied === i ? <Check size={12} className="motion-safe:animate-pop" /> : null}
                  {i < next || copied === i ? 'Copied' : 'Copy'}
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
          className="mt-3 inline-flex items-center gap-1 self-start rounded-md border border-dashed border-border px-3 py-1.5 text-sm text-soft hover:border-accent/60 hover:text-text"
        >
          <Plus size={14} />
          Add a tab · {tabs.length} of {MAX_TABS}
        </button>
      )}
    </Card>
  );
}
