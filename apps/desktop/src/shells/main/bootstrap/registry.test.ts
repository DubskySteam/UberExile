import { describe, expect, it } from 'vitest';
import { type BootService, orderServices, runServices } from './registry';

const svc = (
  id: string,
  after?: string[],
  start: BootService['start'] = () => {},
): BootService => ({
  id,
  after,
  start,
});

describe('orderServices', () => {
  it('puts dependencies first and keeps declaration order otherwise', () => {
    const order = orderServices([svc('c', ['a']), svc('a'), svc('b'), svc('d', ['c', 'b'])]);
    expect(order.map((s) => s.id)).toEqual(['a', 'c', 'b', 'd']);
  });

  it('rejects duplicate ids, unknown deps and cycles', () => {
    expect(() => orderServices([svc('a'), svc('a')])).toThrow(/duplicate/);
    expect(() => orderServices([svc('a', ['nope'])])).toThrow(/unknown service "nope"/);
    expect(() => orderServices([svc('a', ['b']), svc('b', ['a'])])).toThrow(/cycle a → b → a/);
  });
});

describe('runServices', () => {
  it('starts in order and reports progress for every service', async () => {
    const calls: string[] = [];
    const progress: string[] = [];
    const report = await runServices(
      [svc('b', ['a'], () => void calls.push('b')), svc('a', [], async () => void calls.push('a'))],
      (done, total) => progress.push(`${done}/${total}`),
    );
    expect(calls).toEqual(['a', 'b']);
    expect(progress).toEqual(['1/2', '2/2']);
    expect(report.started).toEqual(['a', 'b']);
  });

  it('skips dependents of a failed service but still starts the rest', async () => {
    const report = await runServices([
      svc('a', [], () => {
        throw new Error('boom');
      }),
      svc('b', ['a']),
      svc('c', ['b']),
      svc('d'),
    ]);
    expect(report.failed.map((f) => f.id)).toEqual(['a']);
    expect(report.skipped).toEqual([
      { id: 'b', missing: ['a'] },
      { id: 'c', missing: ['b'] },
    ]);
    expect(report.started).toEqual(['d']);
  });

  it('disposes started services in reverse order, once', async () => {
    const stopped: string[] = [];
    const report = await runServices([
      svc('a', [], () => () => stopped.push('a')),
      svc('b', ['a'], async () => () => stopped.push('b')),
    ]);
    report.dispose();
    report.dispose();
    expect(stopped).toEqual(['b', 'a']);
  });
});
