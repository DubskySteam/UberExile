import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FEATURES } from './registry';

const featuresDir = fileURLToPath(new URL('../../features/', import.meta.url));

describe('feature registry', () => {
  it('has unique kebab-case ids', () => {
    const ids = FEATURES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('registers every folder in src/features', () => {
    const entries = existsSync(featuresDir)
      ? readdirSync(featuresDir, { withFileTypes: true })
      : [];
    const folders = entries
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    expect(FEATURES.map((f) => f.id).sort()).toEqual(folders);
  });

  it('supports at least one game per feature and has unique action/widget ids', () => {
    for (const f of FEATURES) {
      expect(f.games.length, f.id).toBeGreaterThan(0);
      const actions = (f.hotkeyActions ?? []).map((a) => a.id);
      const widgets = (f.overlayWidgets ?? []).map((w) => w.id);
      expect(new Set(actions).size, `${f.id} hotkey actions`).toBe(actions.length);
      expect(new Set(widgets).size, `${f.id} overlay widgets`).toBe(widgets.length);
    }
  });

  it('gives widget options only to widgets the feature declares', () => {
    for (const f of FEATURES) {
      const widgets = (f.overlayWidgets ?? []).map((w) => w.id);
      for (const id of Object.keys(f.widgetSettings ?? {})) {
        expect(widgets, `${f.id} widgetSettings`).toContain(id);
      }
    }
  });
});
