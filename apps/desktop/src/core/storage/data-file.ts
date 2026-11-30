// App data files (not settings): one plugin-store JSON file per concern, e.g. `trade-history.json`.
// Main window only. Before Tauri is available (tests, overlay) reads give undefined and writes no-op.
import { load, type Store } from '@tauri-apps/plugin-store';

const files = new Map<string, Promise<Store | null>>();

function open(file: string): Promise<Store | null> {
  let store = files.get(file);
  if (!store) {
    store = load(file, { defaults: {}, autoSave: false }).catch((e: unknown) => {
      console.warn(`data-file: ${file} unavailable`, e);
      return null;
    });
    files.set(file, store);
  }
  return store;
}

export async function readDataKey(file: string, key: string): Promise<unknown> {
  const store = await open(file);
  return store ? await store.get(key) : undefined;
}

export async function writeDataKey(file: string, key: string, value: unknown): Promise<void> {
  const store = await open(file);
  if (!store) return;
  await store.set(key, value);
  await store.save();
}
