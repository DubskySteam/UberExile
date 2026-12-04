// The contract every feature implements in `features/<id>/index.ts`. The main shell registry
// lists them; features never import each other.
import type { GameId } from '@uberexile/domain';
import type { LogEventOf, LogEventType, ParsedLogEvent } from '@uberexile/domain/log';
import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import type { DynamicHotkeyActions, HotkeyActionDefinition } from '@/core/hotkeys';
import type { FeatureSettingsDefinition } from '@/core/settings';
import type { OverlayWidgetDefinition } from '@/core/widgets';

export interface FeatureDefinition<S = unknown> {
  /** kebab-case, the folder name, declared once in the feature's `id.ts`. Frozen once shipped. */
  id: string;
  title: string;
  icon: LucideIcon;
  /**
   * Games this feature works for. For any other game the page is greyed out, `activate` does
   * not run, and its hotkeys and widgets are off.
   */
  games: readonly GameId[];
  status: 'stub' | 'beta' | 'stable';
  /** Main-window page. */
  Page?: ComponentType;
  /** The widgets from the feature's `overlay.ts` (the overlay window imports only that file). */
  overlayWidgets?: readonly OverlayWidgetDefinition[];
  /** Persisted settings under `features.<id>`; read/update with `useFeatureSettings`. */
  settings?: FeatureSettingsDefinition<S>;
  /** Section on the Settings page: one or more `Card`s, laid out in the page's card grid. */
  SettingsPanel?: ComponentType;
  /** Actions users can bind to keys on the Hotkeys page. */
  hotkeyActions?: readonly HotkeyActionDefinition[];
  /** Actions that change at runtime (e.g. user-defined chat commands); added after `hotkeyActions`. */
  dynamicHotkeyActions?: DynamicHotkeyActions;
  /**
   * Runs in the MAIN window while the current game is one of `games`. Subscribe through `ctx`
   * and return a disposer; a game switch disposes and activates again.
   */
  activate?(ctx: FeatureContext): () => void;
}

export interface FeatureContext {
  /** The game this activation runs for. Constant for its lifetime. */
  getGame(): GameId;
  onLogEvent<T extends LogEventType>(
    type: T,
    handler: (e: ParsedLogEvent<LogEventOf<T>>) => void,
  ): () => void;
}

/** True when `feature` runs for `game`. */
export const supportsGame = (feature: { games: readonly GameId[] }, game: GameId): boolean =>
  feature.games.includes(game);
