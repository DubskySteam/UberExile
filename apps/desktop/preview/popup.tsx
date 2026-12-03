// Preview only: renders the real overlay price popup with the states from popup-states.ts.
// `?state=<name>` shows one popup (fed through a fake sync transport, so ticking and the
// buttons run the real reducers); without it, every state side by side in iframes.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HTTP_STATUS_STORE, INITIAL_HTTP_STATUS } from '@/core/net';
import type { SyncTransport } from '@/core/sync';
import { startSyncMirror } from '@/core/sync';
import { ACTION_EVENT, REQUEST_EVENT, snapshotEvent } from '@/core/sync/types';
import {
  INITIAL_INSPECTOR_STATE,
  INSPECTOR_STORE,
  type InspectorState,
  inspectorReducers,
} from '@/features/item-inspector/state';
import { PricePopup } from '@/features/item-inspector/ui/widgets/PricePopup';
import { POPUP_STATES, stateFor } from './popup-states';
import '@/styles.css';

const name = new URLSearchParams(location.search).get('state');

function fakeTransport(initial: InspectorState): SyncTransport {
  const states: Record<string, unknown> = {
    [INSPECTOR_STORE]: initial,
    [HTTP_STATUS_STORE]: INITIAL_HTTP_STATUS,
  };
  const handlers = new Map<string, (payload: unknown) => void>();
  const push = (store: string) => handlers.get(snapshotEvent(store))?.({ state: states[store] });
  return {
    send(event, payload) {
      const msg = payload as { name: string; action?: string; payload?: unknown };
      if (event === REQUEST_EVENT) push(msg.name);
      if (event === ACTION_EVENT && msg.name === INSPECTOR_STORE && msg.action) {
        const reduce = inspectorReducers[msg.action as keyof typeof inspectorReducers] as (
          s: InspectorState,
          p: unknown,
        ) => InspectorState;
        states[INSPECTOR_STORE] = reduce(states[INSPECTOR_STORE] as InspectorState, msg.payload);
        console.info('popup action', msg.action, msg.payload);
        push(INSPECTOR_STORE);
      }
    },
    listen(event, handler) {
      handlers.set(event, handler);
      return Promise.resolve(() => handlers.delete(event));
    },
  };
}

function All() {
  const [width] = useState(340);
  return (
    <div className="flex flex-wrap items-start gap-4 p-4">
      {Object.keys(POPUP_STATES).map((s) => (
        <figure key={s} className="flex flex-col gap-1">
          <figcaption className="font-mono text-xs text-muted">{s}</figcaption>
          <iframe
            title={s}
            src={`?state=${s}`}
            style={{ width, height: 640 }}
            className="rounded border border-border"
          />
        </figure>
      ))}
    </div>
  );
}

const root = createRoot(document.getElementById('root') as HTMLElement);
if (name) {
  startSyncMirror(
    fakeTransport({
      ...INITIAL_INSPECTOR_STATE,
      view: {
        drag: true,
        priceKey: 'Ctrl+Shift+D',
        style: new URLSearchParams(location.search).get('style') === 'minimal' ? 'minimal' : 'full',
      },
      popup: stateFor(name),
      seq: 1,
    }),
  );
  root.render(
    <StrictMode>
      <div className="p-5" data-popup-state={name}>
        <PricePopup startDrag={() => undefined} />
      </div>
    </StrictMode>,
  );
} else {
  root.render(<All />);
}
