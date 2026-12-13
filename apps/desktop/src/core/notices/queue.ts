import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { readDataKey, writeDataKey } from '@/core/storage';
import { NOTICES } from './registry';

// The notices waiting to be read, oldest first, kept in their own data file until dismissed.
// Each change is written right away (no debounce): a migration queues its notice before it
// writes the migrated data back, so a crash in between can show a notice twice but never lose it.

/** Data file and key: frozen once shipped. */
export const NOTICES_FILE = 'notices.json';
const KEY = 'pending';

export interface NoticeIo {
  read(): Promise<unknown>;
  write(ids: readonly string[]): Promise<void>;
}

/** Known ids from `raw`, each once, in order; anything else is dropped. */
export function sanitizeNotices(raw: unknown, known: (id: string) => boolean): string[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.filter((x): x is string => typeof x === 'string' && known(x));
  return [...new Set(ids)];
}

/** `pending` with `ids` appended, skipping ones already queued. */
export function withNotices(pending: readonly string[], ids: readonly string[]): string[] {
  return [...new Set([...pending, ...ids])];
}

export interface NoticeQueue {
  useNotices: UseBoundStore<StoreApi<{ pending: string[] }>>;
  /** Reads the file. Boot service: runs before anything queues. */
  load(): Promise<void>;
  /** Adds the ids not queued yet and saves. Ids without a notice are ignored. */
  queue(ids: readonly string[]): Promise<void>;
  dismiss(id: string): Promise<void>;
}

export function createNoticeQueue(
  io: NoticeIo = {
    read: () => readDataKey(NOTICES_FILE, KEY),
    write: (ids) => writeDataKey(NOTICES_FILE, KEY, ids),
  },
  known: (id: string) => boolean = (id) => Object.hasOwn(NOTICES, id),
): NoticeQueue {
  const useNotices = create<{ pending: string[] }>(() => ({ pending: [] }));
  /** False until the file was read. Nothing is written before: that could drop stored notices. */
  let loaded = false;
  /** Writes run one after another, each with the latest list, so the file never ends up stale. */
  let writing: Promise<void> = Promise.resolve();
  const save = (next: string[]) => {
    useNotices.setState({ pending: next });
    if (!loaded) return writing;
    writing = writing.then(() =>
      io
        .write(useNotices.getState().pending)
        .catch((e: unknown) => console.error(`${NOTICES_FILE}: save failed`, e)),
    );
    return writing;
  };
  return {
    useNotices,
    async load() {
      try {
        useNotices.setState({ pending: sanitizeNotices(await io.read(), known) });
        loaded = true;
      } catch (e) {
        // Shown this session only: saving now would overwrite the unreadable file.
        console.error(`${NOTICES_FILE}: load failed; not saving notices this session`, e);
      }
    },
    async queue(ids) {
      const prev = useNotices.getState().pending;
      const next = withNotices(
        prev,
        ids.filter((id) => known(id)),
      );
      if (next.length !== prev.length) await save(next);
    },
    async dismiss(id) {
      const prev = useNotices.getState().pending;
      if (prev.includes(id)) await save(prev.filter((x) => x !== id));
    },
  };
}

export const noticeQueue = createNoticeQueue();
