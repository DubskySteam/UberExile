// Trade Manager page: the Open or the History tab (picked in the page header, remembered).
import { useFeatureSettings } from '@/core/settings';
import { tradeSettingsOwner } from '../settings';
import { HistoryTab } from './HistoryTab';
import { OpenTab } from './OpenTab';

export function TradeManagerPage() {
  const [settings] = useFeatureSettings(tradeSettingsOwner);
  return settings.pageTab === 'history' ? <HistoryTab /> : <OpenTab />;
}
