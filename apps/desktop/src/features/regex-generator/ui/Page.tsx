// Regex Generator: saved searches (and on Maps the map preview) on the left; the
// answer card with the string, then the tab's own card (map mods, vendor wishes or custom terms).
// The tab itself is picked in the page header.
import type { GameId } from '@uberexile/domain';
import { MAP_MODS } from '@uberexile/domain/regex';
import { useMemo } from 'react';
import { useFeatureSettings, useSettings } from '@/core/settings';
import { Card, RailLayout } from '@/shared/ui';
import { mapsStateFor } from '../map-sets';
import {
  addPreset,
  buildQuery,
  deletePreset,
  renamePreset,
  type TabState,
  toPreset,
} from '../query';
import { mapInsight, matchingPreset } from '../saved';
import { removeMod } from '../selection';
import { type Preset, type RegexSettings, regexSettingsOwner } from '../settings';
import { CustomTab } from './CustomTab';
import { MapPreview } from './MapPreview';
import { MapsTab, modLabel } from './MapsTab';
import { SavedSearches } from './SavedSearches';
import { SearchAnswer } from './SearchAnswer';
import { VendorTab } from './VendorTab';

function currentTab(s: RegexSettings, game: GameId): TabState {
  if (s.tab === 'maps') return { tab: 'maps', state: mapsStateFor(s.maps, game) };
  if (s.tab === 'vendor') return { tab: 'vendor', state: s.vendor };
  return { tab: 'custom', state: s.custom };
}

const UNSAVED = {
  maps: 'Unsaved map search',
  vendor: 'Unsaved vendor search',
  custom: 'Unsaved search',
};

export function RegexGeneratorPage() {
  const game = useSettings((s) => s.settings.game);
  const [s, update] = useFeatureSettings(regexSettingsOwner);
  const active = useMemo(() => currentTab(s, game), [s, game]);
  const result = useMemo(() => buildQuery(active, game), [active, game]);
  const current = matchingPreset(s.presets, active);
  const insight = useMemo(() => {
    if (active.tab !== 'maps') return null;
    const mods = MAP_MODS[active.state.set];
    const label = (id: string) => {
      const m = mods.find((x) => x.id === id);
      return m ? modLabel(m.lines) : id;
    };
    return mapInsight(result.unmatched.map(label), result.alsoMatches.map(label));
  }, [active, result]);

  const save = (name: string) => {
    update({ presets: addPreset(s.presets, toPreset(crypto.randomUUID(), name, active)) });
  };
  const load = (p: Preset) => update({ tab: p.tab, [p.tab]: p.state });

  const rail = (
    <div className="flex min-h-0 min-w-0 flex-col gap-4">
      <SavedSearches
        className={active.tab === 'maps' ? 'shrink grow-0 basis-auto' : 'flex-1'}
        presets={s.presets}
        game={game}
        current={current}
        canSave={result.query.length > 0}
        onSave={save}
        onLoad={load}
        onRename={(id, name) => update({ presets: renamePreset(s.presets, id, name) })}
        onDelete={(id) => update({ presets: deletePreset(s.presets, id) })}
      />
      {active.tab === 'maps' && (
        <MapPreview
          className="min-h-44 flex-1"
          state={active.state}
          mods={MAP_MODS[active.state.set]}
          onRemove={(id) => update({ maps: removeMod(active.state, id) })}
        />
      )}
    </div>
  );

  return (
    <RailLayout rail={rail}>
      <SearchAnswer
        name={current?.name ?? UNSAVED[active.tab]}
        result={result}
        insight={insight}
        empty={active.tab === 'custom' ? 'No terms yet.' : undefined}
        counts={
          active.tab === 'maps'
            ? {
                avoid: active.state.avoid.length,
                want: active.state.want.length + (active.state.minQuantity > 0 ? 1 : 0),
              }
            : undefined
        }
      />
      {active.tab === 'maps' && (
        <MapsTab game={game} state={active.state} onChange={(maps) => update({ maps })} />
      )}
      {active.tab === 'vendor' && (
        <Card fill aria-label="Vendor items" title="Vendor items" className="min-h-0 flex-1">
          <VendorTab game={game} state={active.state} onChange={(vendor) => update({ vendor })} />
        </Card>
      )}
      {active.tab === 'custom' && (
        <Card fill aria-label="Custom terms" title="Custom terms" className="min-h-0 flex-1">
          <CustomTab state={active.state} onChange={(custom) => update({ custom })} />
        </Card>
      )}
    </RailLayout>
  );
}
