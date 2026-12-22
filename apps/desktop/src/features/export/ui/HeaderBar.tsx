// Page header: the picked size and its pixels.
import { useFeatureSettings } from '@/core/settings';
import { PageChip } from '@/shared/ui';
import { IMAGE_DIMENSIONS } from '../image/spec';
import { exportOwner } from '../settings';
import { SIZE_LABEL } from './ImageOptions';

export function HeaderBar() {
  const [settings] = useFeatureSettings(exportOwner);
  const { width, height } = IMAGE_DIMENSIONS[settings.size];
  return (
    <PageChip>
      {SIZE_LABEL[settings.size]} size · {width} × {height}
    </PageChip>
  );
}
