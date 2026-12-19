// Main window only. Settings → Data: how much the app stores, and deleting older leagues' data.
import { commands, type StorageEntry, type StorageLocation } from '@/core/ipc';

export {
  type LeagueDataKind,
  type LeagueDataSource,
  registerLeagueData,
  useLeagueData,
} from './registry';
export { formatBytes, type StorageRow, type StorageRowId, storageRows, totalBytes } from './rows';

/** Sizes of the data files and the log, webview and export folders. */
export function storageUsage(): Promise<StorageEntry[]> {
  return commands.dataStorageUsage();
}

/** Opens one of the app's folders in Explorer. */
export async function openDataFolder(location: StorageLocation): Promise<void> {
  await commands.dataOpenFolder(location);
}
