// Main window only: hands the run in progress (the act and the gap to the best run) to core, where
// Discord Presence picks it up. Built from the widget's state, which already follows the run.
import type { GameId } from '@uberexile/domain';
import type { FeatureContext } from '@/core/feature';
import { type CampaignProgress, setCampaignProgress } from '@/core/session/main';
import type { SplitsWidgetState } from './state';
import { widgetStore } from './widget-sync';

export function campaignProgress(s: SplitsWidgetState, game: GameId): CampaignProgress | null {
  return s.run ? { game, act: s.run.act, vsBestMs: s.run.delta } : null;
}

interface Source {
  getState(): SplitsWidgetState;
  subscribe(listener: () => void): () => void;
}

const widgetSource: Source = {
  getState: () => widgetStore.getState(),
  subscribe: (l) => widgetStore.useStore.subscribe(l),
};

/** Publishes the run now and on every change of the widget's state. Returns a disposer. */
export function activateCampaignShare(
  ctx: Pick<FeatureContext, 'getGame'>,
  store: Source = widgetSource,
  publish: (p: CampaignProgress | null) => void = setCampaignProgress,
): () => void {
  const push = () => publish(campaignProgress(store.getState(), ctx.getGame()));
  push();
  const off = store.subscribe(push);
  return () => {
    off();
    publish(null);
  };
}
