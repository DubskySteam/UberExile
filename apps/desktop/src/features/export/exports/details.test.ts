import { createSession } from '@uberexile/domain/session';
import { describe, expect, it } from 'vitest';
import { FALLBACK_THEME } from '@/core/export/main';
import { type HotkeyAction, resolveHotkeys } from '@/core/hotkeys';
import { renderImage } from '../image/layout';
import { exportSettings, IMAGE_SIZES } from '../settings';
import { buildExport } from './build';
import { hotkeyGroups } from './hotkeys';
import { buildSession } from './session';
import { context, full, HOUR, history, NOW, run } from './test-context';

const settings = exportSettings.defaults;

const action = (id: string, title: string, defaultBinding?: string): HotkeyAction => ({
  id,
  title,
  defaultBinding,
  sendsGameInput: false,
  run: () => {},
});

describe('hotkey groups', () => {
  const actions = [
    action('item-inspector.price-check', 'Price check', 'CommandOrControl+D'),
    action('item-inspector.wiki', 'Open wiki'),
    action('hotkeys.hideout', '/hideout', 'F5'),
  ];
  const titles = { 'item-inspector': 'Item Inspector', hotkeys: 'Hotkeys' };

  it('lists bound keys only, with chat commands as their own group', () => {
    const { bindings } = resolveHotkeys(actions, {});
    const groups = hotkeyGroups(bindings, titles, (a) => a.replace('CommandOrControl', 'Ctrl'));
    expect(groups).toEqual([
      {
        title: 'Item Inspector',
        commands: false,
        keys: [{ action: 'Price check', key: 'Ctrl+D' }],
      },
      { title: 'Chat commands', commands: true, keys: [{ action: '/hideout', key: 'F5' }] },
    ]);
  });

  it('drops an action the player unbound', () => {
    const { bindings } = resolveHotkeys(actions, { 'hotkeys.hideout': null });
    const groups = hotkeyGroups(bindings, titles, (a) => a);
    expect(JSON.stringify(groups)).not.toContain('/hideout');
  });

  it('puts every key in one list when asked', () => {
    const spec = buildExport('hotkeys', full(), {
      ...settings,
      hotkeys: { include: ['tools', 'commands'], layout: 'list' },
    });
    const panel = spec.panels[0];
    expect(panel?.kind === 'keys' && panel.groups.map((g) => g.keys.length)).toEqual([2]);
  });
});

describe('session summary', () => {
  const previous = { ...settings.session, which: 'previous' as const };

  it('shows an earlier play session from the stored runs', () => {
    const ctx = context({ mapHistory: history, session: { ...full().session, startedAt: NOW } });
    const spec = buildSession(ctx, previous);
    expect(spec.tiles.find((t) => t.label === 'Maps')?.value).toBe('8');
    // Level 90 at the first run, 91 at the last.
    expect(JSON.stringify(spec.chips)).toContain('{"text":"1 "},{"text":"level-up"');
  });

  it('leaves level-ups out when the runs never knew the level', () => {
    const runs = history.runs.map((r) => ({ ...r, character: undefined }));
    const ctx = context({
      mapHistory: { ...history, runs },
      session: { ...full().session, startedAt: NOW },
    });
    expect(JSON.stringify(buildSession(ctx, previous).chips)).not.toContain('level-up');
  });

  it('says so when there is no earlier session', () => {
    expect(buildSession(context(), previous).empty).toBe('No earlier session stored yet');
  });

  it('the current session without runs shows its numbers and an empty note', () => {
    const spec = buildSession(context({ now: NOW + HOUR }), settings.session);
    expect(spec.tiles[0]).toMatchObject({ label: 'Session time', value: '3h 0m' });
    expect(spec.empty).toBe('No maps run in this session');
  });
});

describe('image snapshots', () => {
  for (const size of IMAGE_SIZES) {
    it(`trade history (${size})`, () => {
      expect(
        renderImage(buildExport('trade', full(), settings), size, FALLBACK_THEME),
      ).toMatchSnapshot();
    });
  }
  it('map runs, run times and fastest list', () => {
    const spec = buildExport('maps', full(), {
      ...settings,
      maps: { ...settings.maps, chart: 'times', list: 'fastest' },
    });
    expect(renderImage(spec, 'discord', FALLBACK_THEME)).toMatchSnapshot();
  });
  it('hotkeys (tall)', () => {
    expect(
      renderImage(buildExport('hotkeys', full(), settings), 'tall', FALLBACK_THEME),
    ).toMatchSnapshot();
  });
  it('league recap (square)', () => {
    expect(
      renderImage(buildExport('league', full(), settings), 'square', FALLBACK_THEME),
    ).toMatchSnapshot();
  });
});

describe('the line next to Copy image', () => {
  it('names the best day of a trade range', () => {
    expect(buildExport('trade', full(), settings).insight).toBe(
      'Thursday was your best day: 2 sales, 4 divine and 5 chaos.',
    );
    const today = { ...settings, trade: { ...settings.trade, range: 'today' as const } };
    expect(buildExport('trade', full(), today).insight).toBeUndefined();
    expect(buildExport('trade', context(), settings).insight).toBeUndefined();
    const bought = { ...settings, trade: { ...settings.trade, side: 'all' as const } };
    expect(buildExport('trade', full(), bought).insight).toBe(
      'Thursday was your busiest day: 2 trades.',
    );
  });

  it('names the most run map, and a session without deaths', () => {
    expect(buildExport('maps', full(), settings).insight).toMatch(
      /^(Strand|Crimson Temple) Map was your most run map: 4 times, 6:[0-9]{2} on average\.$/,
    );
    const session = {
      ...createSession(NOW - 2 * HOUR),
      maps: [run(8), run(9)].map((r) => ({ ...r, seed: 1 })),
    };
    expect(buildExport('session', context({ session }), settings).insight).toBe(
      'No deaths in 2 maps.',
    );
    const poe2 = context({ game: 'poe2', session });
    expect(buildExport('session', poe2, settings).insight).toBe('No deaths in 2 waystones.');
    expect(buildExport('hotkeys', full(), settings).insight).toBeUndefined();
  });
});
