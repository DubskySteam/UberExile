// Main-window services, started by runServices() before the first render.
// Order comes from `after`, not from the position in this list.
import { loadSettings } from '@/core/settings';
import { startThemeSync } from '@/core/theme/main';
import { loadAppInfo } from './app-info';
import type { BootService } from './registry';

export const MAIN_SERVICES: readonly BootService[] = [
  { id: 'settings', start: loadSettings },
  // Applies the theme setting and mirrors it to the overlay window.
  { id: 'theme', after: ['settings'], start: startThemeSync },
  { id: 'app-info', start: loadAppInfo },
];
