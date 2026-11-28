// Main-window services, started by runServices() before the first render.
// Order comes from `after`, not from the position in this list.
import { applyTheme, DEFAULT_THEME } from '@/core/theme';
import { loadAppInfo } from './app-info';
import type { BootService } from './registry';

export const MAIN_SERVICES: readonly BootService[] = [
  // The theme setting arrives with core/settings; until then the default applies.
  { id: 'theme', start: () => applyTheme(DEFAULT_THEME) },
  { id: 'app-info', start: loadAppInfo },
];
