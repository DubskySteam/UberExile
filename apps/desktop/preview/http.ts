// Answers @tauri-apps/plugin-http in the browser preview. The plugin sends the request line in
// the invoke options (`client-config` header), which mockIPC drops, so setup.ts routes
// `plugin:http|*` here before mockIPC sees it. Responses come from a scenario's fake market;
// without one every request fails like an offline network.
import type { FakeResponse } from './market';

export type Market = (method: string, url: string) => FakeResponse;

interface Pending {
  method: string;
  url: string;
}

const requests = new Map<number, Pending>();
const bodies = new Map<number, { bytes: Uint8Array; read: boolean }>();
let nextRid = 1;

/** One chunk of body bytes plus the plugin's trailing flag byte (1 = end of stream). */
const chunk = (bytes: Uint8Array, last: boolean) => {
  const out = new Uint8Array(bytes.byteLength + 1);
  out.set(bytes);
  out[bytes.byteLength] = last ? 1 : 0;
  return Array.from(out);
};

export function handleHttpCall(
  cmd: string,
  args: unknown,
  options: { headers?: Record<string, string> } | undefined,
  market: Market | null,
): unknown {
  const a = (args ?? {}) as Record<string, unknown>;
  switch (cmd) {
    case 'plugin:http|fetch': {
      if (!market) throw new Error('no network in the browser preview');
      const config = JSON.parse(decodeURIComponent(options?.headers?.['client-config'] ?? '{}'));
      const rid = nextRid++;
      requests.set(rid, { method: String(config.method ?? 'GET'), url: String(config.url) });
      return rid;
    }
    case 'plugin:http|fetch_send': {
      const req = requests.get(Number(a.rid));
      if (!req || !market) throw new Error('preview http: unknown request');
      requests.delete(Number(a.rid));
      const res = market(req.method, req.url);
      const rid = nextRid++;
      bodies.set(rid, { bytes: new TextEncoder().encode(JSON.stringify(res.body)), read: false });
      console.info(`[preview] ${req.method} ${req.url} → ${res.status}`);
      return {
        status: res.status,
        statusText: res.status === 200 ? 'OK' : 'Not Found',
        url: req.url,
        headers: [['content-type', 'application/json']],
        rid,
      };
    }
    case 'plugin:http|fetch_read_body': {
      const body = bodies.get(Number(a.rid));
      if (!body || body.read) {
        bodies.delete(Number(a.rid));
        return chunk(new Uint8Array(), true);
      }
      body.read = true;
      return chunk(body.bytes, false);
    }
    default:
      // fetch_cancel, fetch_cancel_body
      bodies.delete(Number(a.rid));
      return null;
  }
}
