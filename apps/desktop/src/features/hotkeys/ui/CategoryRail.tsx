// The categories on the left: a search over actions and keys, then one row per tool with its
// keys, the chat commands and import/export.
import { AppWindow, ArrowDownUp, Keyboard, MessageSquare, Search } from 'lucide-react';
import { useHotkeyCatalog } from '@/core/hotkeys';
import { Input, ListItem, ListRail } from '@/shared/ui';
import type { HotkeyCategory } from '../categories';

export function CategoryRail({
  categories,
  active,
  keysOf,
  query,
  onQuery,
  onPick,
}: {
  categories: readonly HotkeyCategory[];
  active: string;
  /** The category's keys as shown (`Ctrl+D`), bound ones only. */
  keysOf(c: HotkeyCategory): string[];
  query: string;
  onQuery(q: string): void;
  onPick(id: string): void;
}) {
  const icons = useHotkeyCatalog((s) => s.icons);
  const iconOf = (c: HotkeyCategory) =>
    c.kind === 'commands'
      ? MessageSquare
      : c.kind === 'transfer'
        ? ArrowDownUp
        : c.id === 'app'
          ? AppWindow
          : (icons[c.id] ?? Keyboard);
  return (
    <ListRail
      aria-label="Hotkey categories"
      className="text-sm"
      tools={
        <div className="relative w-full">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted" />
          <Input
            size="sm"
            type="search"
            aria-label="Search actions and keys"
            placeholder="Search actions and keys"
            className="pl-8"
            value={query}
            onChange={(e) => onQuery(e.currentTarget.value)}
          />
        </div>
      }
    >
      {categories.length === 0 && <p className="px-3 py-2 text-xs text-muted">Nothing matches.</p>}
      {categories.map((c) => {
        const Icon = iconOf(c);
        const keys = keysOf(c);
        return (
          <ListItem
            key={c.id}
            picked={c.id === active}
            onPick={() => onPick(c.id)}
            leading={<Icon size={16} className="shrink-0 text-muted" />}
            label={c.label}
            trailing={c.kind === 'transfer' ? undefined : String(c.actionIds.length)}
            detail={
              c.kind === 'transfer'
                ? 'Your keys and commands as one file'
                : keys.length > 0
                  ? keys.join(' · ')
                  : 'Not set'
            }
          />
        );
      })}
    </ListRail>
  );
}
