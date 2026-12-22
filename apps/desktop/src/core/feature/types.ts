// The contract every feature implements in `features/<id>/index.ts`. The main shell registry
// lists them; features never import each other.
import type { GameId } from '@uberexile/domain';
import type { LogEventOf, LogEventType, ParsedLogEvent } from '@uberexile/domain/log';
import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';
import type { DynamicHotkeyActions, HotkeyActionDefinition } from '@/core/hotkeys';
import type { FeatureSettingsDefinition } from '@/core/settings';
import type { OverlayWidgetDefinition, WidgetSettings } from '@/core/widgets';

/** Sidebar groups, in display order. */
export const FEATURE_GROUPS = ['in-game', 'crafting', 'setup'] as const;
export type FeatureGroup = (typeof FEATURE_GROUPS)[number];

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
  /** Sidebar heading the tool is listed under (display only, not persisted). Default: setup. */
  group?: FeatureGroup;
  /**
   * Main window only: a live count shown next to the sidebar row (e.g. open trades). A React
   * hook; 0 hides the pill.
   */
  useNavCount?: () => number;
  /** Main-window page. */
  Page?: ComponentType;
  /** Rest of the page header after the title (page tabs, session timer). Main window only. */
  HeaderActions?: ComponentType;
  /** The widgets from the feature's `overlay.ts` (the overlay window imports only that file). */
  overlayWidgets?: readonly OverlayWidgetDefinition[];
  /** Widget id → its options on the Overlays page. Main window only. */
  widgetSettings?: Readonly<Record<string, WidgetSettings>>;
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
  /**
   * Starter content for a new install (main window, after settings load, before hotkeys
   * register). Runs on every start until the first-run quick start is finished, so it must only
   * add what is missing.
   */
  onNewInstall?(): void;
}

export interface FeatureContext {
  /** The game this activation runs for. Constant for its lifetime. */
  getGame(): GameId;
  onLogEvent<T extends LogEventType>(
    type: T,
    handler: (e: ParsedLogEvent<LogEventOf<T>>) => void,
  ): () => void;
  /** Every new Client.txt line, once per batch, also the ones no event is parsed from. */
  onLogLines(handler: (lines: readonly string[]) => void): () => void;
}

/** True when `feature` runs for `game`. */
export const supportsGame = (feature: { games: readonly GameId[] }, game: GameId): boolean =>
  feature.games.includes(game);
