// Overlay popup: the item under the price. Rares with a trade result list their searchable mods
// as ticks; everything else gets a short, left-aligned summary (the page shows the full card).
import type { ItemModifier, ParsedItem } from '@uberexile/domain/item';
import { cn } from '@/shared/ui';
import { modTag } from '../../popup-mods';
import type { InspectorState } from '../../state';
import { RARITY_TEXT } from './ItemCard';
import { type ModDraft, ModList } from './PopupMods';

type Popup = NonNullable<InspectorState['popup']>;

const CAPTION = 'text-[10px] uppercase tracking-[0.08em] text-muted';

const MOD_TEXT: Partial<Record<ItemModifier['source'], string>> = {
  crafted: 'text-mod-crafted',
  enchant: 'text-mod-crafted',
  fractured: 'text-mod-fractured',
};

/** Name (rarity colour) + base, gem level, quality, item level. */
function NameLine({ item }: { item: ParsedItem }) {
  const color = item.rarity ? RARITY_TEXT[item.rarity] : 'text-rarity-normal';
  const facts = [
    item.name ? item.baseType : null,
    item.gemLevel !== null && `level ${item.gemLevel}`,
    item.quality !== null && item.quality > 0 && `+${item.quality}%`,
    item.itemLevel !== null && `ilvl ${item.itemLevel}`,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex items-baseline justify-between gap-2 px-0.5">
      <p
        className={cn('min-w-0 truncate font-title font-semibold', color)}
        title={item.name ?? item.baseType}
      >
        {item.name ?? item.baseType}
      </p>
      {facts && <p className="shrink-0 text-[11px] text-muted">{facts}</p>}
    </div>
  );
}

function Flags({ item }: { item: ParsedItem }) {
  const { corrupted, mirrored, unidentified } = item.flags;
  if (!corrupted && !mirrored && !unidentified) return null;
  return (
    <p className="mt-1 flex gap-2 px-0.5 text-[11px]">
      {corrupted && <span className="text-corrupted">Corrupted</span>}
      {mirrored && <span className="text-muted">Mirrored</span>}
      {unidentified && <span className="text-muted">Unidentified</span>}
    </p>
  );
}

function Mods({ mods }: { mods: readonly ItemModifier[] }) {
  if (mods.length === 0) return null;
  return (
    <ul className="mt-1.5 flex flex-col gap-0.5 px-0.5 text-xs">
      {mods.map((m, i) => {
        const t = modTag(m.source, m.tier);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: mods can repeat text
          <li key={i} className="flex justify-between gap-2">
            <span className={MOD_TEXT[m.source] ?? 'text-mod'}>{m.text}</span>
            {t && (
              <span className="whitespace-nowrap text-[10px] text-muted" title={m.name}>
                {t}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ItemSection({ popup, draft }: { popup: Popup; draft: ModDraft }) {
  const { item, trade } = popup;
  if (!item) return null;
  const rows = trade?.rows ?? [];
  return (
    <div className="border-t border-border bg-panel/60 px-3 py-2.5">
      <NameLine item={item} />
      {rows.length > 0 ? (
        <>
          <p className={cn(CAPTION, 'mt-1 mb-1 px-0.5')}>
            Search with {draft.count} of {rows.length} mods
          </p>
          <ModList rows={rows} draft={draft} item={item} />
          {trade && trade.unmapped.length > 0 && (
            <p className="mt-1 px-0.5 text-[10px] text-muted" title={trade.unmapped.join('\n')}>
              +{trade.unmapped.length} {trade.unmapped.length === 1 ? 'mod' : 'mods'} the trade site
              can't search
            </p>
          )}
        </>
      ) : (
        <Mods mods={item.modifiers} />
      )}
      <Flags item={item} />
    </div>
  );
}
