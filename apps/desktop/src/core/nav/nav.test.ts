import { describe, expect, it } from 'vitest';
import { navigate } from './index';

const idle = { settingsSection: null, request: null };

describe('navigate', () => {
  it('picks the Settings category, or leaves a request for any other page', () => {
    expect(navigate(idle, 'settings', 'data')).toEqual({
      page: 'settings',
      settingsSection: 'data',
      request: null,
    });
    expect(navigate(idle, 'export', 'trade').request).toEqual({ page: 'export', section: 'trade' });
  });

  it('drops a request once another page opens', () => {
    const asked = navigate(idle, 'export', 'trade');
    expect(navigate(asked, 'export').request).toEqual({ page: 'export', section: 'trade' });
    expect(navigate(asked, 'dashboard').request).toBeNull();
  });
});
