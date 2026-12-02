// Answers the Tauri plugin calls (`invoke('plugin:<name>|<cmd>')`) in the browser preview.
// Stores live in memory for the page's lifetime; nothing reaches the network or the OS.

type Args = Record<string, unknown> | undefined;
type StoreData = Map<string, unknown>;

const stores = new Map<string, StoreData>();
const rids = new Map<number, StoreData>();
let nextRid = 1;
let clipboard = '';

/** Pre-fills a store file before the app loads it (scenario settings). */
export function seedStore(path: string, entries: Record<string, unknown>): void {
  stores.set(path, new Map(Object.entries(entries)));
}

function openStore(path: string): number {
  let data = stores.get(path);
  if (!data) {
    data = new Map();
    stores.set(path, data);
  }
  const rid = nextRid++;
  rids.set(rid, data);
  return rid;
}

function store(cmd: string, a: Record<string, unknown>): unknown {
  if (cmd === 'load' || cmd === 'get_store') return openStore(String(a.path));
  const data = rids.get(Number(a.rid));
  if (!data) throw new Error(`preview store: unknown resource ${String(a.rid)}`);
  const key = String(a.key);
  switch (cmd) {
    case 'get':
      // structuredClone: the real plugin hands out copies, never live references.
      return [structuredClone(data.get(key)), data.has(key)];
    case 'set':
      data.set(key, structuredClone(a.value));
      return null;
    case 'has':
      return data.has(key);
    case 'delete':
      return data.delete(key);
    case 'clear':
    case 'reset':
      data.clear();
      return null;
    case 'keys':
      return [...data.keys()];
    case 'values':
      return [...data.values()];
    case 'entries':
      return [...data.entries()];
    case 'length':
      return data.size;
    default:
      return null; // save, reload, close
  }
}

export function handlePluginCall(cmd: string, args: Args): unknown {
  const [plugin = '', name = ''] = cmd.replace(/^plugin:/, '').split('|');
  const a = args ?? {};
  switch (plugin) {
    case 'store':
      return store(name, a);
    case 'clipboard-manager':
      if (name === 'read_text') return clipboard;
      if (name === 'write_text') clipboard = String(a.text ?? '');
      return null;
    case 'opener':
      if (name === 'open_url') window.open(String(a.url), '_blank', 'noopener');
      return null;
    case 'http':
      throw new Error('no network in the browser preview');
    case 'updater':
      return null; // check(): no update available
    case 'global-shortcut':
    case 'window':
    case 'webview':
    case 'resources':
    case 'app':
      return null; // accepted, no effect
    default:
      console.warn(`[preview] no mock for ${cmd}; answered null`);
      return null;
  }
}
