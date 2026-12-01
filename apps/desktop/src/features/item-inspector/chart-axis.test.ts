import { describe, expect, it } from 'vitest';
import { yAxisWidth } from './chart-axis';

describe('yAxisWidth', () => {
  it('grows with the longest label', () => {
    const short = yAxisWidth(['3 c', '4 c']);
    const long = yAxisWidth(['1,234.5 c', '980 c']);
    expect(long).toBeGreaterThan(short);
    expect(long).toBe(Math.ceil(9 * 6.6 + 10));
  });

  it('stays within 32..96 px', () => {
    expect(yAxisWidth([])).toBe(32);
    expect(yAxisWidth(['1'])).toBe(32);
    expect(yAxisWidth(['123,456,789,012.5 div'])).toBe(96);
  });
});
