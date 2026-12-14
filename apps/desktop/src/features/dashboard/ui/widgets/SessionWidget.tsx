// Overlay widget: the zone timer grown into the session's numbers. Reads the synced session and
// widget stores by name (never imports the tracker or settings, which are main-window only).
import type { SessionState } from '@uberexile/domain/session';
import { SESSION_STORE } from '@/core/session';
import { useSynced } from '@/core/sync';
import { OVERLAY_LAYOUT_STORE, type OverlayLayoutState } from '@/core/widgets';
import { useNow } from '@/shared/lib/use-now';
import { widgetView } from '../../session-widget';
import { INITIAL_WIDGET_STATE, WIDGET_STORE, type WidgetState } from '../../state';
import { SessionWidgetView } from './SessionWidgetView';

const gameOf = (s: OverlayLayoutState) => s.game ?? 'poe1';

export function SessionWidget() {
  const session = useSynced<SessionState>(SESSION_STORE) ?? null;
  const widget = useSynced<WidgetState>(WIDGET_STORE) ?? INITIAL_WIDGET_STATE;
  const game = useSynced(OVERLAY_LAYOUT_STORE, gameOf) ?? 'poe1';
  const now = useNow();
  const view = widgetView({ session, level: widget.level, stats: widget.stats, game }, now);
  return <SessionWidgetView view={view} layout={widget.layout} />;
}
