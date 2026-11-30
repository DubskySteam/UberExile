// Live log tail state: fed by the Rust `LogTailState` event + an initial status query.
import { create } from 'zustand';
import { commands, events, type LogTailState } from '@/core/ipc';

const STOPPED: LogTailState = { state: 'stopped', path: null, error: null };

export const useLogTail = create<LogTailState>(() => STOPPED);

/** Main window only. Listens first, then queries, so no change is missed. Returns an unlisten. */
export async function startLogTailState(): Promise<() => void> {
  const off = await events.logTailState.listen(({ payload }) => useLogTail.setState(payload));
  try {
    useLogTail.setState(await commands.logTailStatus());
  } catch (e) {
    console.error('log tail status failed', e);
  }
  return off;
}
