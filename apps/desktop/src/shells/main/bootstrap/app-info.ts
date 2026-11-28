import { create } from 'zustand';
import { type AppInfo, commands } from '@/core/ipc';

/** Version and build kind from Rust (`app_info`); null until loaded or when the call failed. */
export const useAppInfo = create<{ info: AppInfo | null }>(() => ({ info: null }));

export async function loadAppInfo(): Promise<void> {
  useAppInfo.setState({ info: await commands.appInfo() });
}
