import { describe, expect, it, vi } from 'vitest';
import type { LogTailState } from '@/core/ipc';

const ipc = vi.hoisted(() => ({
  emit: null as ((s: LogTailState) => void) | null,
}));

vi.mock('@/core/ipc', () => ({
  events: {
    logTailState: {
      listen: async (h: (e: { payload: LogTailState }) => void) => {
        ipc.emit = (payload) => h({ payload });
        return () => {};
      },
    },
  },
  commands: {
    logTailStatus: async (): Promise<LogTailState> => ({
      state: 'missing',
      path: 'C:/x/Client.txt',
      error: null,
    }),
  },
}));

const { startLogTailState, useLogTail } = await import('./tail');

describe('log tail state', () => {
  it('starts from the status query, then follows events', async () => {
    expect(useLogTail.getState().state).toBe('stopped');
    await startLogTailState();
    expect(useLogTail.getState()).toMatchObject({ state: 'missing', path: 'C:/x/Client.txt' });
    ipc.emit?.({ state: 'error', path: 'C:/x/Client.txt', error: 'denied' });
    expect(useLogTail.getState()).toMatchObject({ state: 'error', error: 'denied' });
  });
});
