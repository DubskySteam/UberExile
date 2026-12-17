import { GAME_IDS, type GameId } from '@uberexile/domain';
import { z } from 'zod';
import { DEFAULT_FONT, DEFAULT_THEME, FONT_IDS, THEME_IDS } from '@/core/theme';

// The flat `app` object in settings.json, split by concern. Each fragment owns its keys and their
// defaults; schema.ts merges them, so the shape on disk stays one flat object. Keys are frozen:
// renaming one needs a migration (see migrate.ts).

/** A slice of the app settings: its fields and their defaults. */
export interface SettingsFragment<Shape extends z.ZodRawShape> {
  readonly shape: Shape;
  readonly defaults: z.infer<z.ZodObject<Shape>>;
}

function fragment<Shape extends z.ZodRawShape>(
  shape: Shape,
  defaults: z.infer<z.ZodObject<Shape>>,
): SettingsFragment<Shape> {
  return { shape, defaults };
}

/** One value per game, stored as `{ poe1: …, poe2: … }`. */
function perGame<T extends z.ZodType>(value: T) {
  return z.object(Object.fromEntries(GAME_IDS.map((g) => [g, value])) as Record<GameId, T>);
}

function nullPerGame(): Record<GameId, null> {
  return Object.fromEntries(GAME_IDS.map((g) => [g, null])) as Record<GameId, null>;
}

/** User overrides for one overlay widget. x/y = top-left as a fraction of the overlay. */
export const overlayWidgetPrefsSchema = z.object({
  enabled: z.boolean().optional(),
  x: z.number().min(0).max(1).optional(),
  y: z.number().min(0).max(1).optional(),
  /** Placements keyed by resolution `WxH`. The scale range matches the widget layout limits. */
  at: z
    .record(
      z.string().regex(/^\d+x\d+$/),
      z.object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        scale: z.number().min(0.5).max(2).optional(),
      }),
    )
    .optional(),
  /** Missing = fully opaque. The minimum matches the widget layout's lowest opacity. */
  opacity: z.number().min(0.2).max(1).optional(),
});

export const gameSettings = fragment(
  {
    game: z.enum(GAME_IDS),
    /** Absolute path to Client.txt. Override; null = auto-detect. */
    clientLogPath: z.string().min(1).nullable(),
    /** Trade league per game. null = auto (current temporary softcore, else Standard). */
    leagues: perGame(z.string().min(1).nullable()),
    /** Last exe the tracker saw per game, used by the Start button. null = unknown. */
    gameExePaths: perGame(z.string().min(1).nullable()),
    /** The player's character per game, shared by the session and the trade manager. '' = not set. */
    characterNames: perGame(z.string().max(40)),
  },
  {
    game: 'poe1',
    clientLogPath: null,
    leagues: nullPerGame(),
    gameExePaths: nullPerGame(),
    characterNames: { poe1: '', poe2: '' },
  },
);

export const overlaySettings = fragment(
  {
    /** Tauri accelerator that toggles the overlay. */
    overlayHotkey: z.string().min(1),
    /** Overlay widget prefs keyed by `<featureId>.<widgetId>`; missing = widget defaults. */
    overlayWidgets: z.record(z.string(), overlayWidgetPrefsSchema),
    /** Stash tab names seen with coordinates > 12, so later highlights use the quad grid. */
    stashQuadTabs: z.array(z.string()).max(200),
  },
  { overlayHotkey: 'CommandOrControl+Shift+Space', overlayWidgets: {}, stashQuadTabs: [] },
);

export const inputSettings = fragment(
  {
    /** Put the previous clipboard text back after copying a hovered item. */
    restoreClipboard: z.boolean(),
    /**
     * Hotkey overrides keyed by global action id (`<featureId>.<actionId>`).
     * Missing = the action's default; null = unbound. `app.toggle-overlay` defaults to overlayHotkey.
     */
    hotkeys: z.record(z.string(), z.string().min(1).nullable()),
  },
  { restoreClipboard: true, hotkeys: {} },
);

export const shellSettings = fragment(
  {
    /** UI colour theme, main window and overlay. */
    theme: z.enum(THEME_IDS),
    /** UI font (body and titles), main window and overlay. */
    font: z.enum(FONT_IDS),
    /** Look for a new UberExile release once at start. Installing always needs a click. */
    updateCheckOnStart: z.boolean(),
    /** Main window resizes from the corners only and keeps 16:9. */
    lockAspectRatio: z.boolean(),
    /** Opt-in: send crash reports (scrubbed) to the developer. Off until the player turns it on. */
    diagnostics: z.object({ crashReports: z.boolean() }),
    /** The first-run quick start ran (or was skipped). Installs updated from older versions skip it. */
    quickStart: z.object({ done: z.boolean() }),
  },
  {
    theme: DEFAULT_THEME,
    font: DEFAULT_FONT,
    updateCheckOnStart: true,
    lockAspectRatio: true,
    diagnostics: { crashReports: false },
    quickStart: { done: false },
  },
);

export const APP_SETTINGS_FRAGMENTS = [gameSettings, overlaySettings, inputSettings, shellSettings];
