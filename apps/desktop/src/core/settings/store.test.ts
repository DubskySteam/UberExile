import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS } from './schema';
import { type SettleDeps, settleStoredSettings } from './store';

function deps() {
  const calls: string[] = [];
  const d: SettleDeps & { calls: string[] } = {
    calls,
    queueNotices: vi.fn(async (ids: readonly string[]) => {
      calls.push(`queue ${ids.join(',')}`);
    }),
    write: vi.fn(async () => {
      calls.push('write');
    }),
  };
  return d;
}

describe('settleStoredSettings', () => {
  it('writes nothing back for current settings', async () => {
    const d = deps();
    const out = await settleStoredSettings({ ...DEFAULT_APP_SETTINGS }, {}, d);
    expect(out).toEqual(DEFAULT_APP_SETTINGS);
    expect(d.write).not.toHaveBeenCalled();
  });

  it('writes a migration back after queueing its notices', async () => {
    const d = deps();
    const { characterName: _, ...old } = DEFAULT_APP_SETTINGS;
    const features = { 'trade-manager': { version: 1, value: { characterName: 'Exile' } } };
    const out = await settleStoredSettings(old, features, d);
    expect(out.characterName).toBe('Exile');
    expect(d.calls).toEqual(['queue ', 'write']);
  });
});
