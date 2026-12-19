// Settings categories: built-in groups + one per feature with a SettingsPanel.
import {
  Database,
  Download,
  LifeBuoy,
  type LucideIcon,
  Network,
  ScrollText,
  SlidersHorizontal,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { FeatureDefinition } from '@/core/feature';
import { SETTINGS_SECTIONS } from '@/core/nav';

export type BuiltinSection = (typeof SETTINGS_SECTIONS)[keyof typeof SETTINGS_SECTIONS];

export type SettingsCategory =
  | { kind: 'builtin'; id: BuiltinSection; label: string; icon: LucideIcon }
  | { kind: 'feature'; id: string; label: string; icon: LucideIcon; Panel: ComponentType };

type FeatureLike = Pick<FeatureDefinition, 'id' | 'title' | 'icon' | 'SettingsPanel'>;

const builtin = (id: BuiltinSection, label: string, icon: LucideIcon): SettingsCategory => ({
  kind: 'builtin',
  id,
  label,
  icon,
});

/** General, Game & log, Network, then features in registry order, Updates, Data and Help last. */
export function settingsCategories(features: readonly FeatureLike[]): SettingsCategory[] {
  const featureCategories: SettingsCategory[] = features.flatMap(
    ({ id, title, icon, SettingsPanel }) =>
      SettingsPanel
        ? [{ kind: 'feature' as const, id, label: title, icon, Panel: SettingsPanel }]
        : [],
  );
  return [
    builtin(SETTINGS_SECTIONS.general, 'General', SlidersHorizontal),
    builtin(SETTINGS_SECTIONS.gameLog, 'Game & log', ScrollText),
    builtin(SETTINGS_SECTIONS.network, 'Network', Network),
    ...featureCategories,
    builtin(SETTINGS_SECTIONS.updates, 'Updates', Download),
    builtin(SETTINGS_SECTIONS.data, 'Data', Database),
    builtin(SETTINGS_SECTIONS.help, 'Help', LifeBuoy),
  ];
}

/** The requested category if it exists, else the first one. */
export function activeCategory(
  categories: readonly SettingsCategory[],
  requested: string | null,
): SettingsCategory {
  const first = categories[0];
  if (!first) throw new Error('settingsCategories always has built-in categories');
  return categories.find((c) => c.id === requested) ?? first;
}
