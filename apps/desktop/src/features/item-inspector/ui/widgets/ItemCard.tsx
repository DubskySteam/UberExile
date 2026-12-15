// Tooltip-style item card, used by the overlay popup (compact) and the page detail.
import type { ItemModifier, ItemRarity, ParsedItem, ViewBlock } from '@uberexile/domain/item';
import { itemView } from '@uberexile/domain/item';
import { Fragment, useMemo } from 'react';
import { cn } from '@/shared/ui';

export const RARITY_TEXT: Record<ItemRarity, string> = {
  Normal: 'text-rarity-normal',
  Magic: 'text-rarity-magic',
  Rare: 'text-rarity-rare',
  Unique: 'text-rarity-unique',
  Gem: 'text-rarity-gem',
  Currency: 'text-rarity-currency',
  'Divination Card': 'text-rarity-card',
  Quest: 'text-rarity-normal',
};

const SOCKET_BG: Record<string, string> = {
  R: 'bg-socket-r',
  G: 'bg-socket-g',
  B: 'bg-socket-b',
  W: 'bg-socket-w',
};

const MOD_TEXT: Partial<Record<ItemModifier['source'], string>> = {
  crafted: 'text-mod-crafted',
  enchant: 'text-mod-crafted',
  fractured: 'text-mod-fractured',
};

function Mod({ mod }: { mod: ItemModifier }) {
  const meta = [mod.tier !== undefined ? `T${mod.tier}` : null, mod.name ?? null].filter(Boolean);
  return (
    <li className={cn('flex gap-2', MOD_TEXT[mod.source] ?? 'text-mod')}>
      <span className="flex-1">{mod.text}</span>
      {meta.length > 0 && (
        <span className="shrink-0 text-[10px] text-muted" title={mod.name}>
          {meta.join(' · ')}
        </span>
      )}
    </li>
  );
}

function Block({ block }: { block: ViewBlock }) {
  switch (block.kind) {
    case 'properties':
      return (
        <ul>
          {block.lines.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: static list per render
            <li key={i} className="text-muted">
              {l.label !== null && <>{l.label}: </>}
              <span className={l.augmented ? 'text-mod' : 'text-text'}>{l.value}</span>
            </li>
          ))}
        </ul>
      );
    case 'requirements':
      return <p className="text-muted">{block.text}</p>;
    case 'sockets':
      return (
        <p className="flex items-center gap-2" title="Sockets">
          {block.groups.map((group, g) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: socket groups have no id
            <span key={g} className="flex items-center">
              {group.map((c, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: sockets have no id
                <Fragment key={i}>
                  {i > 0 && <span className="h-0.5 w-1.5 bg-muted" />}
                  <span
                    title={c}
                    className={cn(
                      'size-2.5 rounded-full border border-bg',
                      SOCKET_BG[c] ?? 'bg-muted',
                    )}
                  />
                </Fragment>
              ))}
            </span>
          ))}
        </p>
      );
    case 'itemLevel':
      return (
        <p className="text-muted">
          Item Level: <span className="text-text">{block.value}</span>
        </p>
      );
    case 'mods':
      return (
        <ul>
          {block.mods.map((m, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: mods can repeat text
            <Mod key={i} mod={m} />
          ))}
        </ul>
      );
    case 'description':
      return <p className="text-muted italic">{block.lines.join(' ')}</p>;
    case 'flags':
      return (
        <p className="flex flex-wrap gap-x-2">
          {block.flags.map((f) => (
            <span key={f} className={f === 'Corrupted' ? 'text-corrupted' : 'text-muted'}>
              {f}
            </span>
          ))}
        </p>
      );
    case 'note':
      return <p className="text-accent">Note: {block.text}</p>;
  }
}

export function ItemCard({ item, compact = false }: { item: ParsedItem; compact?: boolean }) {
  const view = useMemo(() => itemView(item), [item]);
  const color = view.rarity ? RARITY_TEXT[view.rarity] : 'text-rarity-normal';
  return (
    <div
      className={cn(
        'rounded-md border border-border bg-bg/80 text-center',
        // No scroll in compact mode: the overlay is click-through, so the card grows instead.
        compact ? 'text-xs' : 'text-sm',
      )}
    >
      <header className={cn('border-b border-border px-2 py-1.5 font-title font-medium', color)}>
        {view.name && <p>{view.name}</p>}
        <p>{view.baseType}</p>
      </header>
      <div className="flex flex-col divide-y divide-border px-2">
        {view.blocks.map((b, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: blocks are positional
          <div key={i} className={cn('py-1.5', b.kind === 'sockets' && 'flex justify-center')}>
            <Block block={b} />
          </div>
        ))}
      </div>
    </div>
  );
}
