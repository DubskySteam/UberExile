import { Gem, Swords } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { SETTINGS_SECTIONS } from '@/core/nav';
import { FEATURES } from '../registry';
import { activeCategory, settingsCategories } from './categories';

const Panel = () => null;
const features = [
  { id: 'dashboard', title: 'Dashboard', icon: Gem, SettingsPanel: Panel },
  { id: 'regex-generator', title: 'Regex', icon: Swords },
  { id: 'trade-manager', title: 'Trade Manager', icon: Swords, SettingsPanel: Panel },
];

describe('settingsCategories', () => {
  it('lists built-ins, then features with a panel in registry order, Updates and Help last', () => {
    expect(settingsCategories(features).map((c) => c.id)).toEqual([
      'general',
      'game-log',
      'network',
      'dashboard',
      'trade-manager',
      'updates',
      'data',
      'help',
    ]);
  });

  it('feature categories carry their title and panel', () => {
    const dashboard = settingsCategories(features).find((c) => c.id === 'dashboard');
    expect(dashboard).toMatchObject({ kind: 'feature', label: 'Dashboard', Panel });
  });

  it('no registered feature id collides with a built-in category', () => {
    const builtins = new Set<string>(Object.values(SETTINGS_SECTIONS));
    expect(FEATURES.map((f) => f.id).filter((id) => builtins.has(id))).toEqual([]);
  });

  it('works without any feature panel', () => {
    expect(settingsCategories([]).map((c) => c.id)).toEqual([
      'general',
      'game-log',
      'network',
      'updates',
      'data',
      'help',
    ]);
  });
});

describe('activeCategory', () => {
  const categories = settingsCategories(features);

  it('picks the requested category', () => {
    expect(activeCategory(categories, 'trade-manager').id).toBe('trade-manager');
    expect(activeCategory(categories, 'updates').id).toBe('updates');
  });

  it('falls back to the first one for null or unknown ids', () => {
    expect(activeCategory(categories, null).id).toBe('general');
    expect(activeCategory(categories, 'removed-feature').id).toBe('general');
  });
});
