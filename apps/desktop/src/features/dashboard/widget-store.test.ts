import { describe, expect, it, vi } from 'vitest';
import { dashboardSettings } from './settings';
import { INITIAL_WIDGET_STATE, type WidgetState } from './state';
import { activateWidgetSync, type WidgetStore, type WidgetSyncDeps } from './widget-store';

function setup(level: number | null = 90) {
  let settings = { ...dashboardSettings.defaults };
  let lvl = level;
  const listeners = { settings: [] as (() => void)[], character: [] as (() => void)[] };
  const deps: WidgetSyncDeps = {
    getSettings: () => settings,
    onSettingsChange: (l) => {
      listeners.settings.push(l);
      return () => listeners.settings.splice(listeners.settings.indexOf(l), 1);
    },
    getLevel: () => lvl,
    onCharacterChange: (l) => {
      listeners.character.push(l);
      return () => listeners.character.splice(listeners.character.indexOf(l), 1);
    },
  };
  let state: WidgetState = INITIAL_WIDGET_STATE;
  const store: WidgetStore = {
    getState: () => state,
    dispatch: vi.fn((_action: 'set', next: WidgetState) => {
      state = next;
    }) as WidgetStore['dispatch'],
  };
  return {
    deps,
    store,
    state: () => state,
    setSettings(patch: Partial<typeof settings>) {
      settings = { ...settings, ...patch };
      for (const l of listeners.settings) l();
    },
    setLevel(next: number | null) {
      lvl = next;
      for (const l of listeners.character) l();
    },
    listeners,
  };
}

describe('activateWidgetSync', () => {
  it('pushes the picked stats, layout and level right away', () => {
    const t = setup(90);
    activateWidgetSync({ getGame: () => 'poe1' }, t.deps, t.store);
    expect(t.state()).toEqual({ ...INITIAL_WIDGET_STATE, level: 90 });
  });

  it('follows settings and level changes', () => {
    const t = setup(90);
    activateWidgetSync({ getGame: () => 'poe1' }, t.deps, t.store);
    t.setSettings({ widgetLayout: 'vertical', widgetStats: ['deaths'] });
    t.setLevel(91);
    expect(t.state()).toEqual({ stats: ['deaths'], layout: 'vertical', level: 91 });
  });

  it('sends nothing when only the session moved on', () => {
    const t = setup(90);
    activateWidgetSync({ getGame: () => 'poe1' }, t.deps, t.store);
    t.setLevel(90);
    expect(t.store.dispatch).toHaveBeenCalledTimes(1);
  });

  it('stops listening when disposed', () => {
    const t = setup();
    activateWidgetSync({ getGame: () => 'poe1' }, t.deps, t.store)();
    expect(t.listeners.settings).toHaveLength(0);
    expect(t.listeners.character).toHaveLength(0);
  });
});
