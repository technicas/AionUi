/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  statusChangedOn: vi.fn(() => () => {}),
  start: vi.fn(),
  stop: vi.fn(),
  changePassword: vi.fn(),
  changePasswordAuth: vi.fn(),
  changeUsername: vi.fn(),
  changeUsernameAuth: vi.fn(),
  generateQRToken: vi.fn(),
  generateQRTokenAuth: vi.fn(),
  openExternal: vi.fn(),
  navigate: vi.fn(),
  logout: vi.fn(() => Promise.resolve()),
  clearAuthCache: vi.fn(),
  isDesktop: false,
  authMode: null as boolean | null,
  status: 'authenticated' as string,
  user: { id: 'u1', username: 'admin' } as { id: string; username: string } | null,
}));

const translate = (key: string, options?: Record<string, unknown>) => {
  if (!options) return key;
  const { defaultValue: _defaultValue, ...params } = options;
  return Object.keys(params).length > 0 ? `${key}:${JSON.stringify(params)}` : key;
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: translate, i18n: { language: 'en-US' } }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ pathname: '/settings/account' }),
  Navigate: ({ to, replace }: { to: string; replace?: boolean }) => (
    <div data-testid='redirect-to' data-to={to} data-replace={String(replace === true)} />
  ),
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => mocks.isDesktop,
  resolveExtensionAssetUrl: (url?: string) => url,
}));

vi.mock('@/renderer/hooks/context/AuthContext', () => ({
  useAuth: () => ({
    status: mocks.status,
    user: mocks.user,
    authMode: mocks.authMode,
    logout: mocks.logout,
    clearAuthCache: mocks.clearAuthCache,
    login: vi.fn(),
    refresh: vi.fn(),
    ready: true,
  }),
  useOptionalAuth: () => ({
    status: mocks.status,
    user: mocks.user,
    authMode: mocks.authMode,
    logout: mocks.logout,
    clearAuthCache: mocks.clearAuthCache,
    login: vi.fn(),
    refresh: vi.fn(),
    ready: true,
  }),
}));

vi.mock('@/renderer/hooks/context/LayoutContext', () => ({
  useLayoutContext: () => ({ isMobile: false }),
}));

vi.mock('@/renderer/hooks/system/useExtensionSettingsTabs', () => ({
  useExtensionSettingsTabs: () => [],
}));

vi.mock('@/renderer/hooks/system/useExtI18n', () => ({
  useExtI18n: () => ({ resolveExtTabName: (tab: { name?: string }) => tab.name ?? 'ext' }),
}));

vi.mock('@/renderer/components/layout/AppLoader', () => ({
  default: () => <div data-testid='app-loader' />,
}));

vi.mock('@/renderer/components/base/AionModal', () => ({
  default: ({
    visible,
    children,
    onOk,
    onCancel,
    title,
    okText,
    cancelText,
    footer,
    confirmLoading,
    showCustomClose = true,
    maskClosable = true,
    escToExit = true,
  }: {
    visible: boolean;
    children: React.ReactNode;
    onOk?: () => void;
    onCancel?: () => void;
    title?: React.ReactNode;
    okText?: React.ReactNode;
    cancelText?: React.ReactNode;
    footer?: React.ReactNode;
    confirmLoading?: boolean;
    showCustomClose?: boolean;
    maskClosable?: boolean;
    escToExit?: boolean;
  }) =>
    visible ? (
      <div
        data-testid='aion-modal'
        data-title={typeof title === 'string' ? title : undefined}
        data-mask-closable={String(maskClosable)}
        data-esc-to-exit={String(escToExit)}
        data-show-close={String(showCustomClose)}
      >
        {showCustomClose && <button type='button' aria-label='Close' data-testid='modal-close' onClick={onCancel} />}
        {children}
        {footer !== undefined ? (
          footer
        ) : (
          <div>
            <button type='button' data-testid='modal-cancel' onClick={onCancel}>
              {cancelText ?? 'Cancel'}
            </button>
            <button type='button' data-testid='modal-ok' disabled={confirmLoading} onClick={onOk}>
              {okText ?? 'OK'}
            </button>
          </div>
        )}
      </div>
    ) : null,
}));

vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return {
    ...actual,
    Message: {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    },
  };
});

vi.mock('@/common/adapter/ipcBridge', () => ({
  shell: { openExternal: { invoke: mocks.openExternal } },
  webui: {
    getStatus: { invoke: mocks.getStatus },
    statusChanged: { on: mocks.statusChangedOn },
    start: { invoke: mocks.start },
    stop: { invoke: mocks.stop },
    changePassword: { invoke: mocks.changePassword },
    changePasswordAuth: { invoke: mocks.changePasswordAuth },
    changeUsername: { invoke: mocks.changeUsername },
    changeUsernameAuth: { invoke: mocks.changeUsernameAuth },
    generateQRToken: { invoke: mocks.generateQRToken },
    generateQRTokenAuth: { invoke: mocks.generateQRTokenAuth },
  },
}));

import { Message } from '@arco-design/web-react';
import AccountSettings from '@/renderer/pages/settings/AccountSettings';
import {
  consumePostAuthLoginNotice,
  consumePostRenameLoginHint,
  resetPostRenameLoginHintForTest,
} from '@/renderer/utils/webui/postRenameLoginHint';

const fakeBackendError = (status: number, backendMessage: string, code = 'UNAUTHORIZED') =>
  Object.assign(new Error(backendMessage), {
    name: 'BackendHttpError',
    status,
    backendMessage,
    code,
  });

const openUsernameModal = async () => {
  fireEvent.click(screen.getByTestId('account-change-username'));
  return screen.findByTestId('aion-modal');
};

const openPasswordModal = async () => {
  fireEvent.click(screen.getByTestId('account-change-password'));
  return screen.findByTestId('aion-modal');
};

const openQrConfirm = async () => {
  fireEvent.click(screen.getByTestId('webui-qr-generate'));
  return screen.findByTestId('aion-modal');
};

const submitQrPassword = (modal: HTMLElement, password: string) => {
  fireEvent.change(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
    target: { value: password },
  });
  fireEvent.click(within(modal).getByTestId('modal-ok'));
};

const fillPasswordForm = (modal: HTMLElement, values: { current?: string; next?: string; confirm?: string }) => {
  if (values.current !== undefined) {
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: values.current },
    });
  }
  if (values.next !== undefined) {
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.newPasswordPlaceholder'), {
      target: { value: values.next },
    });
  }
  if (values.confirm !== undefined) {
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.confirmPasswordPlaceholder'), {
      target: { value: values.confirm },
    });
  }
};

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches: false,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.statusChangedOn.mockReturnValue(() => {});
  mocks.logout.mockResolvedValue(undefined);
  mocks.isDesktop = false;
  mocks.authMode = true;
  mocks.status = 'authenticated';
  mocks.user = { id: 'u1', username: 'admin' };
  localStorage.clear();
  resetPostRenameLoginHintForTest();
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AccountSettings routing and gating', () => {
  it('redirects desktop to /settings/webui', () => {
    mocks.isDesktop = true;
    render(<AccountSettings />);
    expect(screen.getByTestId('redirect-to')).toHaveAttribute('data-to', '/settings/webui');
    expect(screen.getByTestId('redirect-to')).toHaveAttribute('data-replace', 'true');
    expect(screen.queryByText('settings.account')).not.toBeInTheDocument();
  });

  it('redirects browser non-auth backends to /settings/agent (fail-closed)', () => {
    mocks.authMode = false;
    render(<AccountSettings />);
    expect(screen.getByTestId('redirect-to')).toHaveAttribute('data-to', '/settings/agent');
    expect(screen.queryByText('settings.account')).not.toBeInTheDocument();
  });

  it('shows a loader while authMode is unresolved', () => {
    mocks.authMode = null;
    render(<AccountSettings />);
    expect(screen.getByTestId('app-loader')).toBeInTheDocument();
    expect(screen.queryByText('settings.account')).not.toBeInTheDocument();
  });
});

describe('AccountSecurityContent', () => {
  it('renders the three cards and never calls desktop webui lifecycle IPC', async () => {
    render(<AccountSettings />);

    expect(await screen.findByText('settings.account')).toBeInTheDocument();
    expect(screen.getByText('settings.accountDesc')).toBeInTheDocument();
    const username = screen.getByTestId('account-username');
    expect(username).toHaveTextContent('admin');
    expect(username).toHaveAttribute('dir', 'ltr');

    fireEvent.click(screen.getAllByRole('button', { name: 'common.copy' })[0]);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('admin');
    expect(Message.success).toHaveBeenCalledWith('common.copySuccess');

    expect(screen.getByTestId('account-change-username')).toHaveTextContent('settings.webui.changeUsername');
    expect(screen.getByTestId('account-change-password')).toHaveTextContent('settings.webui.changePassword');
    expect(screen.getByText('settings.accountPassword')).toBeInTheDocument();
    expect(screen.getByText('settings.accountPasswordDesc')).toBeInTheDocument();
    expect(screen.getByText('settings.webui.qrLogin')).toBeInTheDocument();
    expect(screen.getByText('settings.webui.qrAuthHint')).toBeInTheDocument();
    expect(screen.getByTestId('webui-qr-generate')).toHaveTextContent('settings.webui.qrGenerate');

    expect(mocks.generateQRTokenAuth).not.toHaveBeenCalled();
    expect(mocks.generateQRToken).not.toHaveBeenCalled();
    expect(mocks.getStatus).not.toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
    expect(mocks.stop).not.toHaveBeenCalled();
    expect(mocks.statusChangedOn).not.toHaveBeenCalled();
  });

  it('renames the user, enters the blocking relogin step and redirects to /login', async () => {
    mocks.changeUsernameAuth.mockResolvedValue({ username: 'admin2' });
    render(<AccountSettings />);

    const modal = await openUsernameModal();
    expect(modal).toHaveAttribute('data-title', 'settings.webui.changeUsername');
    expect(within(modal).getByTestId('change-username-current')).toHaveTextContent('admin');
    expect(within(modal).getByText('settings.webui.usernameSameAsCurrent')).toBeInTheDocument();
    const submit = within(modal).getByRole('button', { name: 'settings.webui.changeUsername' });
    expect(submit).toBeDisabled();

    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder'), {
      target: { value: 'admin2' },
    });
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: 'OldPass1' },
    });
    await waitFor(() => expect(submit).not.toBeDisabled());
    fireEvent.click(submit);

    await waitFor(() =>
      expect(mocks.changeUsernameAuth).toHaveBeenCalledWith({ currentPassword: 'OldPass1', newUsername: 'admin2' })
    );
    await waitFor(() =>
      expect(screen.getByTestId('aion-modal')).toHaveAttribute(
        'data-title',
        'settings.webui.usernameChangedReloginTitle'
      )
    );
    const relogin = screen.getByTestId('aion-modal');
    expect(within(relogin).getByTestId('relogin-username')).toHaveTextContent('admin2');
    expect(within(relogin).queryByText('common.cancel')).not.toBeInTheDocument();
    expect(relogin).toHaveAttribute('data-esc-to-exit', 'false');
    expect(relogin).toHaveAttribute('data-mask-closable', 'false');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('aion-modal')).toBeInTheDocument();

    const go = screen.getByTestId('go-to-login');
    fireEvent.click(go);
    fireEvent.click(go);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true }));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.logout).toHaveBeenCalledTimes(1);
    expect(consumePostRenameLoginHint()).toBe('admin2');
  });

  it('maps rename errors: 401 password, 409, 429 and session invalidation', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.changeUsernameAuth
      .mockRejectedValueOnce(fakeBackendError(401, 'Current password is incorrect'))
      .mockRejectedValueOnce(fakeBackendError(409, 'Conflict', 'CONFLICT'))
      .mockRejectedValueOnce(fakeBackendError(429, 'Too many requests', 'RATE_LIMITED'))
      .mockRejectedValueOnce(fakeBackendError(401, 'Token expired'));
    render(<AccountSettings />);

    const modal = await openUsernameModal();
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder'), {
      target: { value: 'admin2' },
    });
    const passwordInput = within(modal).getByPlaceholderText(
      'settings.webui.currentPasswordPlaceholder'
    ) as HTMLInputElement;
    fireEvent.change(passwordInput, { target: { value: 'WrongPass1' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'settings.webui.changeUsername' }));

    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument());
    await waitFor(() => expect(passwordInput.value).toBe(''));
    await waitFor(() => expect(document.activeElement).toBe(passwordInput));

    fireEvent.change(passwordInput, { target: { value: 'OldPass1' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'settings.webui.changeUsername' }));
    await waitFor(() => expect(within(modal).getByText('settings.webui.usernameTaken')).toBeInTheDocument());

    fireEvent.click(within(modal).getByRole('button', { name: 'settings.webui.changeUsername' }));
    await waitFor(() => expect(within(modal).getByText('settings.webui.tooManyAttempts')).toBeInTheDocument());
    expect(screen.getByTestId('aion-modal')).toBeInTheDocument();

    fireEvent.click(within(modal).getByRole('button', { name: 'settings.webui.changeUsername' }));
    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true });
    expect(screen.queryByText('settings.webui.currentPasswordIncorrect')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it('validates and submits the password change into the blocking relogin step', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.changePasswordAuth.mockResolvedValue(undefined);
    render(<AccountSettings />);

    const modal = await openPasswordModal();
    expect(modal).toHaveAttribute('data-title', 'settings.webui.changePassword');
    expect(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder')).toBeInTheDocument();
    const submit = within(modal).getByTestId('change-password-submit');

    fireEvent.click(submit);
    await waitFor(() => {
      expect(within(modal).getByText('settings.webui.currentPasswordRequired')).toBeInTheDocument();
      expect(within(modal).getByText('settings.webui.newPasswordRequired')).toBeInTheDocument();
      expect(within(modal).getByText('settings.webui.confirmPasswordRequired')).toBeInTheDocument();
    });
    expect(mocks.changePasswordAuth).not.toHaveBeenCalled();

    fillPasswordForm(modal, { current: 'OldPass1', next: 'short', confirm: 'short' });
    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.passwordMinLength')).toBeInTheDocument());
    expect(mocks.changePasswordAuth).not.toHaveBeenCalled();

    fillPasswordForm(modal, { next: 'NewPass456', confirm: 'Different1' });
    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.passwordMismatch')).toBeInTheDocument());
    expect(mocks.changePasswordAuth).not.toHaveBeenCalled();

    fillPasswordForm(modal, { next: 'NewPass456', confirm: 'NewPass456' });
    fireEvent.click(submit);
    await waitFor(() =>
      expect(mocks.changePasswordAuth).toHaveBeenCalledWith({
        currentPassword: 'OldPass1',
        newPassword: 'NewPass456',
      })
    );
    await waitFor(() =>
      expect(screen.getByTestId('aion-modal')).toHaveAttribute(
        'data-title',
        'settings.webui.passwordChangedReloginTitle'
      )
    );
    const relogin = screen.getByTestId('aion-modal');
    expect(within(relogin).getByText('settings.webui.passwordChangedReloginDesc')).toBeInTheDocument();
    expect(within(relogin).queryByText('common.cancel')).not.toBeInTheDocument();
    expect(relogin).toHaveAttribute('data-esc-to-exit', 'false');
    expect(relogin).toHaveAttribute('data-mask-closable', 'false');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('aion-modal')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('go-to-login-password'));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true }));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.logout).toHaveBeenCalledTimes(1);
    expect(consumePostAuthLoginNotice()).toBe('password');
    expect(consumePostRenameLoginHint()).toBeNull();
    expect(localStorage.length).toBe(0);
    for (const call of [
      ...vi.mocked(Message.success).mock.calls,
      ...vi.mocked(Message.error).mock.calls,
      ...vi.mocked(Message.info).mock.calls,
      ...consoleError.mock.calls,
      ...consoleLog.mock.calls,
    ]) {
      expect(JSON.stringify(call)).not.toContain('NewPass456');
      expect(JSON.stringify(call)).not.toContain('OldPass1');
    }
    consoleError.mockRestore();
    consoleLog.mockRestore();
  });

  it('prevents duplicate password submits while loading and keeps cancel disabled', async () => {
    let resolveChange: (() => void) | undefined;
    mocks.changePasswordAuth.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveChange = resolve;
        })
    );
    render(<AccountSettings />);
    const modal = await openPasswordModal();
    fillPasswordForm(modal, { current: 'OldPass1', next: 'NewPass456', confirm: 'NewPass456' });
    const submit = within(modal).getByTestId('change-password-submit');
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.changePasswordAuth).toHaveBeenCalledTimes(1));
    fireEvent.click(submit);
    expect(mocks.changePasswordAuth).toHaveBeenCalledTimes(1);
    expect(within(modal).getByRole('button', { name: 'common.cancel' })).toBeDisabled();
    await act(async () => {
      resolveChange?.();
      await Promise.resolve();
    });
    await waitFor(() =>
      expect(screen.getByTestId('aion-modal')).toHaveAttribute(
        'data-title',
        'settings.webui.passwordChangedReloginTitle'
      )
    );
  });

  it('maps password errors: 401 password, weak password 400s, 429, CSRF, 500 and session', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.changePasswordAuth
      .mockRejectedValueOnce(fakeBackendError(401, 'Current password is incorrect'))
      .mockRejectedValueOnce(fakeBackendError(400, 'Password is too common', 'BAD_REQUEST'))
      .mockRejectedValueOnce(fakeBackendError(400, 'Password must be at least 8 characters', 'BAD_REQUEST'))
      .mockRejectedValueOnce(fakeBackendError(400, 'Password must not exceed 128 characters', 'BAD_REQUEST'))
      .mockRejectedValueOnce(fakeBackendError(429, 'Too many requests', 'RATE_LIMITED'))
      .mockRejectedValueOnce(fakeBackendError(403, 'CSRF token validation failed', 'CSRF_INVALID'))
      .mockRejectedValueOnce(fakeBackendError(500, 'Internal error', 'INTERNAL_ERROR'))
      .mockRejectedValueOnce(fakeBackendError(401, 'Token expired'));
    render(<AccountSettings />);
    const modal = await openPasswordModal();
    const submit = within(modal).getByTestId('change-password-submit');
    fillPasswordForm(modal, { current: 'WrongPass1', next: 'NewPass456', confirm: 'NewPass456' });

    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument());
    const currentInput = within(modal).getByPlaceholderText(
      'settings.webui.currentPasswordPlaceholder'
    ) as HTMLInputElement;
    await waitFor(() => expect(currentInput.value).toBe(''));
    await waitFor(() => expect(document.activeElement).toBe(currentInput));

    fillPasswordForm(modal, { current: 'OldPass1' });
    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.passwordTooCommon')).toBeInTheDocument());

    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.passwordTooShort')).toBeInTheDocument());

    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.passwordTooLong')).toBeInTheDocument());

    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.tooManyAttempts')).toBeInTheDocument());

    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.csrfError')).toBeInTheDocument());

    fireEvent.click(submit);
    await waitFor(() => expect(within(modal).getByText('settings.webui.passwordChangeFailed')).toBeInTheDocument());

    fireEvent.click(submit);
    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true });
    consoleError.mockRestore();
  });

  it('clears password fields and errors when the password modal is closed and reopened', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.changePasswordAuth.mockRejectedValue(fakeBackendError(401, 'Current password is incorrect'));
    render(<AccountSettings />);
    const modal = await openPasswordModal();
    fillPasswordForm(modal, { current: 'WrongPass1', next: 'NewPass456', confirm: 'NewPass456' });
    fireEvent.click(within(modal).getByTestId('change-password-submit'));
    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument());
    fireEvent.click(within(modal).getByRole('button', { name: 'common.cancel' }));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    const reopened = await openPasswordModal();
    expect(
      (within(reopened).getByPlaceholderText('settings.webui.currentPasswordPlaceholder') as HTMLInputElement).value
    ).toBe('');
    expect(within(reopened).queryByText('settings.webui.currentPasswordIncorrect')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it('QR login requires current password, generates an origin-based link, copies and counts down', async () => {
    mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok123', expires_at_ms: Date.now() + 300000 });
    render(<AccountSettings />);

    expect(mocks.generateQRTokenAuth).not.toHaveBeenCalled();
    const modal = await openQrConfirm();
    expect(modal).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
    fireEvent.click(within(modal).getByTestId('modal-ok'));
    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordRequired')).toBeInTheDocument());
    expect(mocks.generateQRTokenAuth).not.toHaveBeenCalled();

    submitQrPassword(modal, 'OldPass1');
    await waitFor(() => expect(mocks.generateQRTokenAuth).toHaveBeenCalledWith({ currentPassword: 'OldPass1' }));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    const url = `${window.location.origin}/qr-login?token=tok123`;
    expect(await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' })).toBeInTheDocument();
    expect(screen.getByTitle(url)).toHaveTextContent(url);
    expect(screen.getByTestId('webui-qr-countdown').textContent).toContain('05:00');
    expect(screen.getByText('settings.webui.qrAuthValidityHint')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'settings.webui.copyQrLink' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(url);
    expect(Message.success).toHaveBeenCalledWith('common.copySuccess');
  });

  it('QR confirm maps wrong password to a cleared, focused field error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.generateQRTokenAuth.mockRejectedValue(fakeBackendError(401, 'Current password is incorrect'));
    render(<AccountSettings />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'WrongPass1');
    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument());
    const input = within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder') as HTMLInputElement;
    await waitFor(() => expect(input.value).toBe(''));
    await waitFor(() => expect(document.activeElement).toBe(input));
    consoleError.mockRestore();
  });

  it.each([
    [429, 'Too many requests', 'RATE_LIMITED', 'settings.webui.tooManyAttempts'],
    [403, 'CSRF token validation failed', 'CSRF_INVALID', 'settings.webui.csrfError'],
    [500, 'Internal error', 'INTERNAL_ERROR', 'settings.webui.qrGenerateFailed'],
  ])('QR confirm maps %i %s to %s', async (status, message, code, expectedKey) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.generateQRTokenAuth.mockRejectedValue(fakeBackendError(status, message, code));
    render(<AccountSettings />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await waitFor(() => expect(within(modal).getByText(expectedKey)).toBeInTheDocument());
    expect(screen.getByTestId('aion-modal')).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
    consoleError.mockRestore();
  });

  it('QR expires, hides the code and regenerates only after confirming the password again', async () => {
    mocks.generateQRTokenAuth
      .mockResolvedValueOnce({ token: 'tok-first', expires_at_ms: Date.now() + 300 })
      .mockResolvedValueOnce({ token: 'tok-second', expires_at_ms: Date.now() + 300000 });
    render(<AccountSettings />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await screen.findByTitle(`${window.location.origin}/qr-login?token=tok-first`);

    await waitFor(() => expect(screen.getByText('settings.webui.qrExpired')).toBeInTheDocument(), { timeout: 3000 });
    expect(screen.getByText('settings.webui.qrExpiredDesc')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'settings.webui.qrLoginTitle' })).not.toBeInTheDocument();
    expect(screen.queryByText(/tok-first/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('settings.webui.qrRegenerate'));
    const confirm = await screen.findByTestId('aion-modal');
    expect(confirm).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
    expect(mocks.generateQRTokenAuth).toHaveBeenCalledTimes(1);
    submitQrPassword(confirm, 'OldPass1');
    await waitFor(() =>
      expect(screen.getByTitle(`${window.location.origin}/qr-login?token=tok-second`)).toBeInTheDocument()
    );
    expect(mocks.generateQRTokenAuth).toHaveBeenCalledTimes(2);
  });

  it('QR falls back to a 5 minute TTL when expires_at_ms is missing and cleans up on unmount', async () => {
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok-fallback' } as {
      token: string;
      expires_at_ms: number;
    });
    const { unmount } = render(<AccountSettings />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' });
    expect(screen.getByTestId('webui-qr-countdown').textContent).toContain('05:00');
    clearIntervalSpy.mockClear();
    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('handles session invalidation from the QR endpoint through the shared cleanup', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.generateQRTokenAuth.mockRejectedValue(fakeBackendError(401, 'Token expired'));
    render(<AccountSettings />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true });
    expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });
});
