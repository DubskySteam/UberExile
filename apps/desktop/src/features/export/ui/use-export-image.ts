// Gathers what the exports read and draws the picked one as SVG for the current options.
import { useEffect, useMemo, useState } from 'react';
import {
  type ExportTheme,
  embeddedFontCss,
  pageFontFaces,
  readExportTheme,
  stackFamilies,
  useExportData,
} from '@/core/export/main';
import { useLeague } from '@/core/game/main';
import { formatAccelerator, resolveHotkeys, useHotkeyCatalog } from '@/core/hotkeys';
import { sessionStore } from '@/core/session/main';
import { useSettings } from '@/core/settings';
import { buildExport } from '../exports/build';
import type { ExportContext } from '../exports/context';
import { hotkeyGroups } from '../exports/hotkeys';
import { renderImage } from '../image/layout';
import type { ImageSpec } from '../image/spec';
import type { ExportSettings } from '../settings';

/** Everything the exports read, kept current. `now` moves when the inputs change. */
export function useExportContext(show: ExportSettings['show']): ExportContext {
  const game = useSettings((s) => s.settings.game);
  const userKeys = useSettings((s) => s.settings.hotkeys);
  const league = useLeague(game);
  const trades = useExportData((s) => s.trades);
  const mapHistory = useExportData((s) => s.mapHistory);
  const campaignRuns = useExportData((s) => s.campaignRuns);
  const session = sessionStore.useStore((s) => s);
  const actions = useHotkeyCatalog((s) => s.actions);
  const titles = useHotkeyCatalog((s) => s.groups);
  // "Today", "Last 7 days" and the session length follow the clock while the page stays open.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => {
    const { bindings } = resolveHotkeys(actions, userKeys);
    return {
      game,
      league,
      // The newest of the minute tick and the session's own clock.
      now: Math.max(now, Date.now()),
      trades,
      mapHistory,
      campaignRuns,
      session,
      hotkeys: hotkeyGroups(bindings, titles, formatAccelerator),
      show,
    };
  }, [
    game,
    league,
    trades,
    mapHistory,
    campaignRuns,
    session,
    actions,
    titles,
    userKeys,
    show,
    now,
  ]);
}

/** The export's colours: the app theme or the picked one, always in the app font. */
export function useExportTheme(choice: ExportSettings['theme']): ExportTheme {
  const appTheme = useSettings((s) => s.settings.theme);
  const font = useSettings((s) => s.settings.font);
  const theme = choice === 'app' ? appTheme : choice;
  return useMemo(() => readExportTheme(theme, font), [theme, font]);
}

/** @font-face rules with the theme's fonts inlined; empty until loaded. */
export function useFontCss(theme: ExportTheme): string {
  const [css, setCss] = useState('');
  useEffect(() => {
    let live = true;
    const families = [...stackFamilies(theme.fontSans), ...stackFamilies(theme.fontTitle)];
    embeddedFontCss(pageFontFaces(families))
      .then((c) => live && setCss(c))
      .catch((e: unknown) => console.error('export: loading fonts failed', e));
    return () => {
      live = false;
    };
  }, [theme.fontSans, theme.fontTitle]);
  return css;
}

export interface ExportImage {
  spec: ImageSpec;
  svg: string;
}

export function useExportImage(settings: ExportSettings, ctx: ExportContext): ExportImage {
  const theme = useExportTheme(settings.theme);
  const fontCss = useFontCss(theme);
  return useMemo(() => {
    const spec = buildExport(settings.pick, ctx, settings);
    return { spec, svg: renderImage(spec, settings.size, theme, fontCss) };
  }, [settings, ctx, theme, fontCss]);
}
