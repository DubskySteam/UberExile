// Main window only: everything here reads or writes files through the store plugin.
export { readDataKey, writeDataKey } from './data-file';
export {
  createPersistedStore,
  type PersistedState,
  type PersistedStore,
  type PersistedStoreOptions,
  type PersistIo,
} from './persisted-store';
export {
  openSettingsDisk,
  readSettingsKey,
  SETTINGS_FILE,
  SETTINGS_KEYS,
  writeSettingsKey,
} from './settings-file';
