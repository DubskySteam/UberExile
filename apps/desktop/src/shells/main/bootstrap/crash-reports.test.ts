import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_APP_SETTINGS, useSettings } from '@/core/settings';
import { startCrashReportSync } from './crash-reports';

vi.mock('@/core/ipc', () => ({ errorMessage: String, commands: {}, events: {} }));

const withReports = (crashReports: boolean) =>
  useSettings.setState({
    settings: { ...useSettings.getState().settings, diagnostics: { crashReports } },
  });

describe('startCrashReportSync', () => {
  beforeEach(() => useSettings.setState({ settings: DEFAULT_APP_SETTINGS }));

  it('sends the stored switch at start and every change after, nothing else', () => {
    const set = vi.fn(async () => true);
    const stop = startCrashReportSync(set);
    expect(set.mock.calls).toEqual([[false]]);
    useSettings.setState({ settings: { ...useSettings.getState().settings, theme: 'abyss' } });
    expect(set).toHaveBeenCalledTimes(1);
    withReports(true);
    withReports(false);
    expect(set.mock.calls).toEqual([[false], [true], [false]]);
    stop();
    withReports(true);
    expect(set).toHaveBeenCalledTimes(3);
  });
});
