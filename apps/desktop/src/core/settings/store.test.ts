import { describe, expect, it, vi } from 'vitest';
import { CHARACTER_NAMES_NOTICE } from '@/core/notices';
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
    const { characterNames: _, ...rest } = DEFAULT_APP_SETTINGS;
    const old = { ...rest, version: 1, characterName: 'Exile' };
    const out = await settleStoredSettings(old, {}, d);
    expect(out.characterNames).toEqual({ poe1: 'Exile', poe2: 'Exile' });
    expect(d.calls).toEqual([`queue ${CHARACTER_NAMES_NOTICE}`, 'write']);
  });

  it('writes back a migration that needs no notice', async () => {
    const d = deps();
    const { characterNames: _, ...rest } = DEFAULT_APP_SETTINGS;
    await settleStoredSettings({ ...rest, version: 1, characterName: '' }, {}, d);
    expect(d.calls).toEqual(['queue ', 'write']);
  });
});
