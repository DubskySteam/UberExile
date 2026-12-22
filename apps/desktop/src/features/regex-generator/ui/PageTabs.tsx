// Page header: Maps | Vendor | Custom, remembered.
import { useFeatureSettings } from '@/core/settings';
import { HeaderTabs } from '@/shared/ui';
import { tabLabel } from '../query';
import { type RegexTab, regexSettingsOwner, TABS } from '../settings';

export function PageTabs() {
  const [s, update] = useFeatureSettings(regexSettingsOwner);
  return (
    <HeaderTabs<RegexTab>
      aria-label="Regex Generator view"
      value={s.tab}
      onChange={(tab) => update({ tab })}
      tabs={TABS.map((t) => ({ value: t, label: tabLabel(t) }))}
    />
  );
}
