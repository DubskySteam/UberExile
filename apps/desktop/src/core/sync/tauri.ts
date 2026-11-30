// Tauri transport: events targeted at the other window, listened on this window only.
import { emitTo } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { SyncTransport } from './types';

export function createTauriTransport(target: 'main' | 'overlay'): SyncTransport {
  const self = getCurrentWebviewWindow();
  return {
    send: (event, payload) =>
      void emitTo(target, event, payload).catch((e: unknown) =>
        console.error(`sync: emit ${event} to ${target} failed`, e),
      ),
    listen: (event, handler) => self.listen(event, (e) => handler(e.payload)),
  };
}
