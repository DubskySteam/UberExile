import { createSplits, type SplitRun } from '@uberexile/domain/splits';
import { describe, expect, it } from 'vitest';
import { exportSettings } from '../settings';
import { buildCampaign, finishedRuns, runLabel } from './campaign';
import { CAMPAIGN_RUNS, context, full, NOW } from './test-context';

const options = exportSettings.defaults.campaign;

describe('campaign run image', () => {
  it('draws the newest run against the best run', () => {
    const spec = buildCampaign(full(), options);
    expect(spec.subtitle).toEqual(['Deadeye', 'Level 69', 'Settlers', 'SC', 'Run 3, a new best']);
    expect(spec.tiles.map((t) => [t.label, t.value])).toEqual([
      ['Final time', '5:51:02'],
      ['Vs your best run', '−7:28'],
      ['New bests', '7 of 10'],
      ['Sum of best', '5:41:23'],
      ['Deaths', '4'],
    ]);
    const bars = spec.panels.find((p) => p.kind === 'bars');
    expect(bars?.kind === 'bars' && bars.bars.map((b) => b.tone)).toEqual([
      'highlight',
      'highlight',
      'highlight',
      'highlight',
      'danger',
      'highlight',
      'base',
      'highlight',
      'base',
      'highlight',
    ]);
    const list = spec.panels.find((p) => p.kind === 'list');
    expect(list?.kind === 'list' && list.rows.slice(0, 3).map((r) => [r.left, r.right])).toEqual([
      ['Act 5', '+6:39'],
      ['Act 10', '−5:02'],
      ['Act 6', '−3:00'],
    ]);
    expect(spec.insight).toBe(
      '7 of 10 acts are new bests. Act 5 lost the most against your best run: 6:39.',
    );
  });

  it('compares with the sum of best segments, which a run can only match or lose to', () => {
    const spec = buildCampaign(full(), { ...options, compare: 'sum' });
    expect(spec.tiles[1]).toMatchObject({
      label: 'Vs sum of best',
      value: '+9:39',
      tone: 'danger',
    });
    const list = spec.panels.find((p) => p.kind === 'list');
    expect(list?.kind === 'list' && list.title).toBe('Biggest swings vs sum of best');
    expect(list?.kind === 'list' && list.rows.every((r) => r.rightTone !== 'success')).toBe(true);
    const bars = spec.panels.find((p) => p.kind === 'bars');
    expect(bars?.kind === 'bars' && bars.bars.findIndex((b) => b.tone === 'danger')).toBe(4);
  });

  it('draws only the picked sections', () => {
    const spec = buildCampaign(full(), { ...options, sections: ['swings'] });
    expect([spec.tiles.length, spec.panels.map((p) => p.kind)]).toEqual([0, ['list']]);
    expect(buildCampaign(full(), { ...options, sections: [] }).empty).toBe(
      'Pick at least one section',
    );
  });

  it('falls back to the newest run when the picked one is gone', () => {
    expect(buildCampaign(full(), { ...options, run: 12345 }).subtitle.at(-1)).toBe(
      'Run 3, a new best',
    );
  });

  it('draws a lone run without comparing it with itself', () => {
    const [only] = CAMPAIGN_RUNS;
    const ctx = context({
      campaignRuns: [
        {
          game: 'poe1',
          league: 'Settlers',
          state: { ...createSplits(), runs: only ? [only] : [], lastAt: NOW },
        },
      ],
    });
    const spec = buildCampaign(ctx, options);
    expect(spec.tiles.map((t) => t.label)).toEqual(['Final time', 'Sum of best', 'Deaths']);
    expect([spec.panels.map((p) => p.kind), spec.insight]).toEqual([['bars'], undefined]);
  });

  it('lists the finished runs newest first, and draws a picked one', () => {
    const [a, b, c] = CAMPAIGN_RUNS as [SplitRun, SplitRun, SplitRun];
    // A tie with the best before it is no new best, and the live run is not finished.
    const tie = { ...c, startedAt: c.startedAt + 1, splits: [...b.splits], seed: 9 };
    const live = { ...c, startedAt: c.startedAt + 2, finishedAt: null, seed: 10 };
    const withTie = context({
      campaignRuns: [
        {
          game: 'poe1',
          league: 'Settlers',
          state: { ...createSplits(), runs: [a, b, tie], live, lastAt: NOW },
        },
      ],
    });
    expect(finishedRuns(withTie).map(runLabel)).toEqual([
      'Run 3 · SC · 5:58:30',
      'Run 2 · SC · 5:58:30, a new best',
      'Run 1 · SC · 6:41:12',
    ]);
    const runs = finishedRuns(full());
    expect(runs.map(runLabel)).toEqual([
      'Run 3 · SC · 5:51:02, a new best',
      'Run 2 · SC · 5:58:30, a new best',
      'Run 1 · SC · 6:41:12',
    ]);
    const first = buildCampaign(full(), { ...options, run: runs[2]?.run.startedAt ?? null });
    expect(first.subtitle.at(-1)).toBe('Run 1');
    // Against the fastest other run, the newest here.
    expect(first.tiles[1]).toMatchObject({ value: '+50:10', tone: 'danger' });
  });

  it('keeps the new bests a run made, also once a later run beat them', () => {
    const run2 = finishedRuns(full())[1]?.run.startedAt ?? null;
    const spec = buildCampaign(full(), { ...options, run: run2 });
    expect(spec.tiles.find((t) => t.label === 'New bests')?.value).toBe('10 of 10');
    const bars = spec.panels.find((p) => p.kind === 'bars');
    expect(bars?.kind === 'bars' && bars.bars.every((b) => b.tone === 'highlight')).toBe(true);
    // Against the run that is the best now, Run 3.
    expect(spec.insight).toBe(
      '10 of 10 acts are new bests. Act 10 lost the most against your best run: 5:02.',
    );
  });

  it('races only runs of the same category', () => {
    const [a, b, c] = CAMPAIGN_RUNS as [SplitRun, SplitRun, SplitRun];
    const hc = { ...c, category: { hardcore: true, ssf: true } };
    const ctx = context({
      campaignRuns: [
        {
          game: 'poe1',
          league: 'Settlers',
          state: { ...createSplits(), runs: [a, b, hc], lastAt: NOW },
        },
      ],
    });
    expect(finishedRuns(ctx).map(runLabel)[0]).toBe('Run 3 · HC SSF · 5:51:02');
    const spec = buildCampaign(ctx, options);
    expect(spec.subtitle.slice(-2)).toEqual(['HC SSF', 'Run 3']);
    // Its first Hardcore SSF run: nothing to race, so no gap, new bests or swings.
    expect(spec.tiles.map((t) => t.label)).toEqual(['Final time', 'Sum of best', 'Deaths']);
    expect(spec.panels.map((p) => p.kind)).toEqual(['bars']);
    expect(spec.insight).toBeUndefined();
  });

  it('says when the league has no finished run', () => {
    expect(buildCampaign(context(), options).empty).toBe(
      'No finished campaign run in this league yet',
    );
  });
});
