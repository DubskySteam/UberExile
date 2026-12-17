import type { GameId } from '@uberexile/domain';
import { MAP_MODS } from '@uberexile/domain/regex';
import { useMemo } from 'react';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { cn } from '@/shared/ui';
import { mapsStateFor } from '../map-sets';
import {
  addPreset,
  buildQuery,
  deletePreset,
  renamePreset,
  type TabState,
  tabLabel,
  toPreset,
} from '../query';
import { removeMod } from '../selection';
import { type Preset, type RegexSettings, regexSettingsOwner, TABS } from '../settings';
import { CustomTab } from './CustomTab';
import { MapPreview } from './MapPreview';
import { MapsTab, modLabel } from './MapsTab';
import { PresetsCard } from './PresetsCard';
import { ResultBox } from './ResultBox';
import { VendorTab } from './VendorTab';

function currentTab(s: RegexSettings, game: GameId): TabState {
  if (s.tab === 'maps') return { tab: 'maps', state: mapsStateFor(s.maps, game) };
  if (s.tab === 'vendor') return { tab: 'vendor', state: s.vendor };
  return { tab: 'custom', state: s.custom };
}

export function RegexGeneratorPage() {
  const game = useSettings((s) => s.settings.game);
  const [s, update] = useFeatureSettings(regexSettingsOwner);
  const active = useMemo(() => currentTab(s, game), [s, game]);
  const result = useMemo(() => buildQuery(active, game), [active, game]);
  const unmatched = useMemo(() => {
    const mods = active.tab === 'maps' ? MAP_MODS[active.state.set] : [];
    const label = (id: string) => {
      const m = mods.find((x) => x.id === id);
      return m ? modLabel(m.lines) : id;
    };
    return result.unmatched.map(label);
  }, [active, result.unmatched]);

  const save = (name: string) => {
    update({ presets: addPreset(s.presets, toPreset(crypto.randomUUID(), name, active)) });
  };
  const load = (p: Preset) => update({ tab: p.tab, [p.tab]: p.state });

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex shrink-0 gap-1 border-b border-border" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={s.tab === t}
            onClick={() => update({ tab: t })}
            className={cn(
              '-mb-px border-b-2 px-3 py-1.5 text-sm',
              s.tab === t ? 'border-accent text-accent' : 'border-transparent text-muted',
            )}
          >
            {tabLabel(t)}
          </button>
        ))}
      </div>
      <ResultBox result={result} unmatched={unmatched} />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(18rem,26%)] gap-3">
        <section
          key={active.tab}
          className="flex min-h-0 flex-col rounded-lg border border-border bg-panel p-3 motion-safe:animate-fade-in"
        >
          {active.tab === 'maps' && (
            <MapsTab game={game} state={active.state} onChange={(maps) => update({ maps })} />
          )}
          {active.tab === 'vendor' && (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <VendorTab
                game={game}
                state={active.state}
                onChange={(vendor) => update({ vendor })}
              />
            </div>
          )}
          {active.tab === 'custom' && (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <CustomTab state={active.state} onChange={(custom) => update({ custom })} />
            </div>
          )}
        </section>
        <aside className="flex min-h-0 flex-col gap-3">
          {active.tab === 'maps' && (
            <div className="max-h-[55%] shrink-0 overflow-y-auto">
              <MapPreview
                state={active.state}
                mods={MAP_MODS[active.state.set]}
                alsoMatches={result.alsoMatches}
                onRemove={(id) => update({ maps: removeMod(active.state, id) })}
              />
            </div>
          )}
          <PresetsCard
            presets={s.presets}
            game={game}
            canSave={result.query.length > 0}
            onSave={save}
            onLoad={load}
            onRename={(id, name) => update({ presets: renamePreset(s.presets, id, name) })}
            onDelete={(id) => update({ presets: deletePreset(s.presets, id) })}
          />
        </aside>
      </div>
    </div>
  );
}
