// Real I/O for the quick-view; tests inject fakes instead.
import { copyHoveredItem } from '@/core/input';
import { getFeatureSettings } from '@/core/settings';
import type { QuickViewDeps } from './quick-view';
import { socketSettingsOwner } from './settings';

export const appDeps: QuickViewDeps = {
  copy: () => copyHoveredItem(false),
  desired: () => getFeatureSettings(socketSettingsOwner).lastInput.desired,
};
