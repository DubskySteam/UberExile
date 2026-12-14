import { describe, expect, it } from 'vitest';
import type { FetchLike } from '../../net';
import { TradeError, tradeJson } from './trade-api';

const answering =
  (status: number, body: string): FetchLike =>
  async () => ({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    json: async () => JSON.parse(body),
    text: async () => body,
  });

describe('tradeJson', () => {
  it("keeps the site's reason for a refused request", async () => {
    const body = '{"error":{"code":2,"message":"Unknown stat provided: pseudo.pseudo_total_x"}}';
    const error = await tradeJson(answering(400, body), 'u').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TradeError);
    expect(error).toMatchObject({
      kind: 'http',
      status: 400,
      detail: 'Unknown stat provided: pseudo.pseudo_total_x',
      message: 'trade site answered 400: Unknown stat provided: pseudo.pseudo_total_x',
    });
  });

  it('falls back to the status when the body has no reason', async () => {
    const error = await tradeJson(answering(503, '<html>down</html>'), 'u').catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ kind: 'http', status: 503, detail: undefined });
    expect((error as Error).message).toBe('trade site answered 503');
  });
});
