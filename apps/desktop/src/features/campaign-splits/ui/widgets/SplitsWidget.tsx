// Overlay widget: the run in progress. Reads its synced store by name (never imports the runs
// store or settings, which are main-window only) and ticks the clock once a second.
import { useSynced } from '@/core/sync';
import { useNow } from '@/shared/lib/use-now';
import { INITIAL_WIDGET_STATE, type SplitsWidgetState, WIDGET_STORE } from '../../state';
import { SplitsWidgetView } from './SplitsWidgetView';

export function SplitsWidget() {
  const state = useSynced<SplitsWidgetState>(WIDGET_STORE) ?? INITIAL_WIDGET_STATE;
  const now = useNow();
  return <SplitsWidgetView state={state} now={now} />;
}
