import { GAME_IDS, GAME_LABEL } from '@uberexile/domain/game';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { refreshLeagues, setLeague, useLeague, useLeagues } from '@/core/game/main';
import { useSettings } from '@/core/settings';
import { cn } from '@/shared/ui';

/** Sidebar top: the game and trade league in one button; the menu switches either. */
export function GameSwitcher() {
  const { settings, update } = useSettings();
  const game = settings.game;
  const chosen = settings.leagues[game];
  const effective = useLeague(game);
  const list = useLeagues((s) => s.lists[game]);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const ids = list?.leagues.map((l) => l.id) ?? [];
  // A chosen league that is not in the list (ended, or offline without a cache) stays visible.
  const leagues = chosen && !ids.includes(chosen) ? [...ids, chosen] : ids;
  const pickLeague = (id: string | null) => {
    void setLeague(game, id);
    setOpen(false);
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          if (!open) void refreshLeagues(game, false);
          setOpen((o) => !o);
        }}
        className="flex w-full items-center gap-3 rounded-lg border border-border bg-panel/40 px-3.5 py-[9px] text-left transition hover:border-accent/60"
      >
        <span aria-hidden="true" className="size-2.5 shrink-0 rotate-45 bg-accent" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm leading-[1.3] font-semibold">
            {GAME_LABEL[game]}
          </span>
          <span className="block truncate text-xs leading-[1.3] text-muted">
            {effective} league
          </span>
        </span>
        <ChevronsUpDown size={14} className="shrink-0 text-muted" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 left-0 z-20 mt-1 flex max-h-96 flex-col overflow-y-auto rounded-md border border-border bg-panel p-1 text-sm shadow-lg"
        >
          <MenuHeading>Game</MenuHeading>
          {GAME_IDS.map((g) => (
            <MenuRow
              key={g}
              checked={g === game}
              label={GAME_LABEL[g]}
              onClick={() => {
                void update({ game: g });
                setOpen(false);
              }}
            />
          ))}
          <MenuHeading>Trade league</MenuHeading>
          <MenuRow
            checked={!chosen}
            label={`Auto (${effective})`}
            onClick={() => pickLeague(null)}
          />
          {leagues.map((id) => (
            <MenuRow key={id} checked={id === chosen} label={id} onClick={() => pickLeague(id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function MenuHeading({ children }: { children: string }) {
  return (
    <p className="px-2 pt-2 pb-1 text-[10px] font-semibold tracking-widest text-muted uppercase">
      {children}
    </p>
  );
}

function MenuRow({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-panel-2',
        checked ? 'text-accent' : 'text-text',
      )}
    >
      <Check size={14} className={checked ? 'opacity-100' : 'opacity-0'} />
      <span className="truncate">{label}</span>
    </button>
  );
}
