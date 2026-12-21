/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';

const mocks = vi.hoisted(() => ({
  isDesktop: false,
  authMode: null as boolean | null,
  pathname: '/settings/account',
  navigate: vi.fn(),
  isMobile: false,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: mocks.pathname }),
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => mocks.isDesktop,
  resolveExtensionAssetUrl: (url?: string) => url,
}));

vi.mock('@/renderer/hooks/context/AuthContext', () => ({
  useOptionalAuth: () => ({ authMode: mocks.authMode }),
  useAuth: () => ({ authMode: mocks.authMode }),
}));

vi.mock('@/renderer/hooks/context/LayoutContext', () => ({
  useLayoutContext: () => ({ isMobile: mocks.isMobile }),
}));

vi.mock('@/renderer/hooks/system/useExtensionSettingsTabs', () => ({
  useExtensionSettingsTabs: () => [],
}));

vi.mock('@/renderer/hooks/system/useExtI18n', () => ({
  useExtI18n: () => ({ resolveExtTabName: (tab: { name?: string }) => tab.name ?? 'ext' }),
}));

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return {
    ...actual,
    Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  };
});

import SettingsSider, { BUILTIN_TAB_IDS } from '@/renderer/pages/settings/components/SettingsSider';
import SettingsPageWrapper, {
  getBuiltinSettingsNavItems,
} from '@/renderer/pages/settings/components/SettingsPageWrapper';

const t = ((key: string) => key) as TFunction;

beforeEach(() => {
  mocks.isDesktop = false;
  mocks.authMode = null;
  mocks.pathname = '/settings/account';
  mocks.navigate.mockReset();
  mocks.isMobile = false;
});

afterEach(() => {
  cleanup();
});

describe('settings navigation account entry', () => {
  it('includes account only for browser + authMode=true at the right position', () => {
    const browserAuth = getBuiltinSettingsNavItems(false, t, true);
    const ids = browserAuth.map((item) => item.id);
    expect(ids).toContain('account');
    expect(ids.indexOf('webui')).toBeLessThan(ids.indexOf('account'));
    expect(ids.indexOf('account')).toBeLessThan(ids.indexOf('system'));
    expect(ids).not.toContain('pet');
    expect(browserAuth.find((item) => item.id === 'account')?.label).toBe('settings.account');

    expect(getBuiltinSettingsNavItems(false, t, false).map((item) => item.id)).not.toContain('account');
    expect(getBuiltinSettingsNavItems(true, t, true).map((item) => item.id)).not.toContain('account');
  });

  it('keeps the desktop builtin order and count unchanged', () => {
    const desktop = getBuiltinSettingsNavItems(true, t, false).map((item) => item.id);
    expect(desktop).toEqual(BUILTIN_TAB_IDS.filter((id) => id !== 'account'));
    expect(desktop).toEqual([
      'agent',
      'model',
      'skills',
      'tools',
      'appearance',
      'webui',
      'pet',
      'system',
      'archived',
      'about',
    ]);
  });

  it('renders the account item under the Account group header when browser authMode=true', () => {
    mocks.authMode = true;
    const { container } = render(<SettingsSider />);

    const accountItem = container.querySelector('[data-settings-id="account"]') as HTMLElement;
    expect(accountItem).not.toBeNull();
    expect(accountItem).toHaveTextContent('settings.account');
    expect(accountItem).toHaveClass('!bg-fill-3');
    expect(accountItem).toHaveAttribute('data-settings-path', 'account');

    const headers = Array.from(container.querySelectorAll('.settings-sider__group-header')).map((el) => el.textContent);
    expect(headers).toContain('settings.groupAccount');
    const children = Array.from(container.querySelector('.settings-sider')?.children ?? []);
    const headerIndex = children.findIndex((el) => el.textContent === 'settings.groupAccount');
    const accountIndex = children.findIndex((el) => el.getAttribute('data-settings-id') === 'account');
    expect(headerIndex).toBeGreaterThanOrEqual(0);
    expect(accountIndex).toBe(headerIndex + 1);

    fireEvent.click(accountItem);
    expect(mocks.navigate).toHaveBeenCalledWith('/settings/account', { replace: true });
  });

  it.each([false, null])('hides account nav and group header when authMode=%s', (mode) => {
    mocks.authMode = mode;
    const { container } = render(<SettingsSider />);
    expect(container.querySelector('[data-settings-id="account"]')).toBeNull();
    expect(screen.queryByText('settings.groupAccount')).not.toBeInTheDocument();
  });

  it('hides account nav on desktop even if authMode is true and keeps pet', () => {
    mocks.isDesktop = true;
    mocks.authMode = true;
    const { container } = render(<SettingsSider />);
    expect(container.querySelector('[data-settings-id="account"]')).toBeNull();
    expect(container.querySelector('[data-settings-id="pet"]')).not.toBeNull();
    expect(screen.queryByText('settings.groupAccount')).not.toBeInTheDocument();
  });

  it('shows account in the mobile top nav when browser authMode=true', () => {
    mocks.isMobile = true;
    mocks.authMode = true;
    render(
      <SettingsPageWrapper>
        <div>content</div>
      </SettingsPageWrapper>
    );

    const accountButton = screen.getByRole('button', { name: 'settings.account' });
    fireEvent.click(accountButton);
    expect(mocks.navigate).toHaveBeenCalledWith('/settings/account', { replace: true });
  });

  it('hides account in the mobile top nav when authMode=false', () => {
    mocks.isMobile = true;
    mocks.authMode = false;
    render(
      <SettingsPageWrapper>
        <div>content</div>
      </SettingsPageWrapper>
    );
    expect(screen.queryByRole('button', { name: 'settings.account' })).not.toBeInTheDocument();
  });
});
