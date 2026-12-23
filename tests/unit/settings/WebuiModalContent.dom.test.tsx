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
  configGet: vi.fn(),
  configSet: vi.fn(),
  navigate: vi.fn(),
  logout: vi.fn(() => Promise.resolve()),
  clearAuthCache: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      if (!options) return key;
      const { defaultValue: _defaultValue, ...params } = options;
      return Object.keys(params).length > 0 ? `${key}:${JSON.stringify(params)}` : key;
    },
    i18n: { language: 'en' },
  }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
}));

vi.mock('@/renderer/hooks/context/AuthContext', () => ({
  useOptionalAuth: () => ({
    logout: mocks.logout,
    clearAuthCache: mocks.clearAuthCache,
  }),
  useAuth: () => ({
    logout: mocks.logout,
    clearAuthCache: mocks.clearAuthCache,
  }),
}));

vi.mock('@/renderer/utils/platform', () => ({ isElectronDesktop: () => true }));

vi.mock('@/renderer/components/base/AionScrollArea', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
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

vi.mock('@/renderer/components/settings/SettingsModal/settingsViewContext', () => ({
  useSettingsViewMode: () => 'modal',
}));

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

vi.mock('@/common/adapter/httpBridge', () => ({
  isBackendHttpError: (error: unknown) =>
    Boolean(
      error && typeof error === 'object' && 'name' in error && (error as { name?: unknown }).name === 'BackendHttpError'
    ),
}));

vi.mock('@/common/config/configService', () => ({
  configService: {
    get: mocks.configGet,
    set: mocks.configSet,
    setLocal: vi.fn(),
    subscribe: vi.fn(() => () => {}),
    whenReady: vi.fn(() => Promise.resolve()),
    isInitialized: () => true,
  },
}));

import { Message } from '@arco-design/web-react';
import WebuiModalContent from '@/renderer/components/settings/SettingsModal/contents/WebuiModalContent';
import {
  resetPostRenameLoginHintForTest,
  consumePostRenameLoginHint,
} from '@/renderer/utils/webui/postRenameLoginHint';
import { deobfuscate, obfuscate } from '@/renderer/utils/webui/rememberedLogin';

const baseStatus = {
  running: true,
  port: 25808,
  allowRemote: false,
  localUrl: 'http://localhost:25808',
  adminUsername: 'admin',
};

const fakeBackendError = (status: number, backendMessage: string, code = 'UNAUTHORIZED') =>
  Object.assign(new Error(backendMessage), {
    name: 'BackendHttpError',
    status,
    backendMessage,
    code,
  });

const resetWebuiTestState = () => {
  mocks.statusChangedOn.mockReset().mockReturnValue(() => {});
  mocks.getStatus.mockReset();
  mocks.changePassword.mockReset().mockResolvedValue(undefined);
  mocks.changePasswordAuth.mockReset().mockResolvedValue(undefined);
  mocks.changeUsername.mockReset();
  mocks.changeUsernameAuth.mockReset();
  mocks.generateQRToken.mockReset();
  mocks.generateQRTokenAuth.mockReset();
  mocks.navigate.mockReset();
  mocks.logout.mockReset().mockResolvedValue(undefined);
  mocks.clearAuthCache.mockReset();
  vi.mocked(Message.success).mockClear();
  vi.mocked(Message.error).mockClear();
  vi.mocked(Message.info).mockClear();
  localStorage.clear();
  resetPostRenameLoginHintForTest();
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
  mocks.configGet
    .mockReset()
    .mockImplementation((key: string) => (key === 'webui.desktop.allowRemote' ? true : undefined));
};

beforeEach(() => {
  resetWebuiTestState();
});

describe('WebuiModalContent remote guard', () => {
  beforeAll(() => {
    // jsdom does not implement matchMedia; arco-design's responsive Form/Grid needs it.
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
    mocks.statusChangedOn.mockReset().mockReturnValue(() => {});
    mocks.getStatus.mockReset();
    mocks.changePassword.mockReset().mockResolvedValue(undefined);
    mocks.changePasswordAuth.mockReset().mockResolvedValue(undefined);
    mocks.changeUsername.mockReset();
    mocks.changeUsernameAuth.mockReset();
    mocks.generateQRToken.mockReset();
    mocks.generateQRTokenAuth.mockReset();
    mocks.navigate.mockReset();
    mocks.logout.mockReset().mockResolvedValue(undefined);
    mocks.clearAuthCache.mockReset();
    vi.mocked(Message.success).mockClear();
    vi.mocked(Message.error).mockClear();
    vi.mocked(Message.info).mockClear();
    localStorage.clear();
    resetPostRenameLoginHintForTest();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    mocks.configGet
      .mockReset()
      .mockImplementation((key: string) => (key === 'webui.desktop.allowRemote' ? true : undefined));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('disables remote access and explains why even when it was previously persisted', async () => {
    mocks.getStatus.mockResolvedValue({
      running: false,
      port: 25808,
      allowRemote: false,
      localUrl: 'http://localhost:25808',
      adminUsername: 'admin',
    });

    render(<WebuiModalContent />);

    expect(await screen.findByText('settings.webui.allowRemoteUnavailable')).toBeInTheDocument();
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(2);
    expect(switches[0]).not.toBeDisabled();
    expect(switches[1]).toBeDisabled();
    expect(switches[1]).toHaveAttribute('aria-checked', 'false');
  });

  it('keeps the local password flow without a current-password field and posts to /api/webui/change-password', async () => {
    mocks.getStatus.mockResolvedValue({ ...baseStatus, authMode: false });

    render(<WebuiModalContent />);

    const openButton = await screen.findByRole('button', { name: 'settings.webui.resetPasswordTooltip' });
    fireEvent.click(openButton);

    expect(screen.queryByPlaceholderText('settings.webui.currentPasswordPlaceholder')).not.toBeInTheDocument();
    expect(screen.getByTestId('aion-modal')).toHaveAttribute('data-title', 'settings.webui.setNewPassword');

    fireEvent.change(screen.getByPlaceholderText('settings.webui.newPasswordPlaceholder'), {
      target: { value: 'NewPass123' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.confirmPasswordPlaceholder'), {
      target: { value: 'NewPass123' },
    });
    fireEvent.click(screen.getByTestId('modal-ok'));

    await waitFor(() => {
      expect(mocks.changePassword).toHaveBeenCalledWith({ newPassword: 'NewPass123' });
    });
    expect(mocks.changePasswordAuth).not.toHaveBeenCalled();
  });

  it('shows username editing and QR login in auth mode without auto-generating a QR token', async () => {
    mocks.getStatus.mockResolvedValue({
      ...baseStatus,
      allowRemote: true,
      networkUrl: 'http://192.168.1.10:25808',
      authMode: true,
    });
    mocks.generateQRToken.mockResolvedValue({ token: 'tok', expires_at_ms: Date.now() + 300000 });

    render(<WebuiModalContent />);

    expect(await screen.findByRole('button', { name: 'settings.webui.changeUsername' })).toBeInTheDocument();
    expect(screen.getByText('settings.webui.qrLogin')).toBeInTheDocument();
    expect(screen.getByText('settings.webui.qrAuthHint')).toBeInTheDocument();
    expect(screen.getByTestId('webui-qr-generate')).toHaveTextContent('settings.webui.qrGenerate');
    expect(screen.queryByRole('img', { name: 'settings.webui.qrLoginTitle' })).not.toBeInTheDocument();
    expect(mocks.generateQRToken).not.toHaveBeenCalled();
    expect(mocks.generateQRTokenAuth).not.toHaveBeenCalled();
  });

  it('keeps username editing and QR login available in local mode', async () => {
    mocks.getStatus.mockResolvedValue({
      ...baseStatus,
      allowRemote: true,
      networkUrl: 'http://192.168.1.10:25808',
      authMode: false,
    });
    mocks.generateQRToken.mockResolvedValue({ token: 'tok', expires_at_ms: Date.now() + 300000 });

    render(<WebuiModalContent />);

    expect(await screen.findByRole('button', { name: 'settings.webui.editUsernameTooltip' })).toBeInTheDocument();
    expect(await screen.findByText('settings.webui.qrLogin')).toBeInTheDocument();
    await waitFor(() => {
      expect(mocks.generateQRToken).toHaveBeenCalled();
    });
  });

  it('requires the current password in auth mode and posts to /api/auth/change-password', async () => {
    mocks.getStatus.mockResolvedValue({ ...baseStatus, authMode: true });

    render(<WebuiModalContent />);

    const openButton = await screen.findByRole('button', { name: 'settings.webui.changePassword' });
    fireEvent.click(openButton);

    expect(screen.getByTestId('aion-modal')).toHaveAttribute('data-title', 'settings.webui.changePassword');
    expect(screen.getByPlaceholderText('settings.webui.currentPasswordPlaceholder')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: 'OldPass123' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.newPasswordPlaceholder'), {
      target: { value: 'NewPass456' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.confirmPasswordPlaceholder'), {
      target: { value: 'NewPass456' },
    });
    fireEvent.click(screen.getByTestId('modal-ok'));

    await waitFor(() => {
      expect(mocks.changePasswordAuth).toHaveBeenCalledWith({
        currentPassword: 'OldPass123',
        newPassword: 'NewPass456',
      });
    });
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it('maps a wrong current password from the auth endpoint to a localized error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue({ ...baseStatus, authMode: true });
    mocks.changePasswordAuth.mockRejectedValue(fakeBackendError(401, 'Current password is incorrect'));

    render(<WebuiModalContent />);

    fireEvent.click(await screen.findByRole('button', { name: 'settings.webui.changePassword' }));
    fireEvent.change(screen.getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: 'WrongPass1' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.newPasswordPlaceholder'), {
      target: { value: 'NewPass456' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.confirmPasswordPlaceholder'), {
      target: { value: 'NewPass456' },
    });
    fireEvent.click(screen.getByTestId('modal-ok'));

    await waitFor(() => {
      expect(Message.error).toHaveBeenCalledWith('settings.webui.currentPasswordIncorrect');
    });
    consoleError.mockRestore();
  });

  it('surfaces a 403 CSRF failure from the auth endpoint with the backend message', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue({ ...baseStatus, authMode: true });
    mocks.changePasswordAuth.mockRejectedValue(fakeBackendError(403, 'CSRF token validation failed', 'CSRF_INVALID'));

    render(<WebuiModalContent />);

    fireEvent.click(await screen.findByRole('button', { name: 'settings.webui.changePassword' }));
    fireEvent.change(screen.getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: 'OldPass123' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.newPasswordPlaceholder'), {
      target: { value: 'NewPass456' },
    });
    fireEvent.change(screen.getByPlaceholderText('settings.webui.confirmPasswordPlaceholder'), {
      target: { value: 'NewPass456' },
    });
    fireEvent.click(screen.getByTestId('modal-ok'));

    await waitFor(() => {
      expect(Message.error).toHaveBeenCalledWith('CSRF token validation failed');
    });
    consoleError.mockRestore();
  });

  it('shows the top steps as pending when WebUI is stopped and marks remote access unavailable', async () => {
    mocks.getStatus.mockResolvedValue({
      running: false,
      port: 25808,
      allowRemote: false,
      localUrl: 'http://localhost:25808',
      adminUsername: 'admin',
    });

    render(<WebuiModalContent />);

    const enableStep = await screen.findByTestId('webui-step-enable');
    const accessStep = screen.getByTestId('webui-step-accessUrl');
    const remoteStep = screen.getByTestId('webui-step-allowRemote');
    expect(enableStep).toHaveAttribute('data-step-state', 'pending');
    expect(accessStep).toHaveAttribute('data-step-state', 'pending');
    expect(enableStep.querySelector('svg')).toBeNull();
    expect(accessStep.querySelector('svg')).toBeNull();
    expect(remoteStep).toHaveAttribute('data-step-state', 'unavailable');
    expect(remoteStep).toHaveAttribute('title', 'settings.webui.allowRemoteUnavailable');
    expect(remoteStep.querySelector('svg')).toBeNull();
  });

  it('marks enable and access-url steps done when WebUI is running, keeping remote unavailable', async () => {
    mocks.getStatus.mockResolvedValue(baseStatus);

    render(<WebuiModalContent />);

    const enableStep = await screen.findByTestId('webui-step-enable');
    await waitFor(() => expect(enableStep).toHaveAttribute('data-step-state', 'done'));
    const accessStep = screen.getByTestId('webui-step-accessUrl');
    const remoteStep = screen.getByTestId('webui-step-allowRemote');
    expect(accessStep).toHaveAttribute('data-step-state', 'done');
    expect(enableStep.querySelector('svg')).not.toBeNull();
    expect(accessStep.querySelector('svg')).not.toBeNull();
    expect(remoteStep).toHaveAttribute('data-step-state', 'unavailable');
    expect(remoteStep.querySelector('svg')).toBeNull();
  });
});

const authStatus = { ...baseStatus, authMode: true };
const localStatus = { ...baseStatus, authMode: false };

const openUsernameModal = async (buttonName: string) => {
  fireEvent.click(await screen.findByRole('button', { name: buttonName }));
  const modal = await screen.findByTestId('aion-modal');
  return modal;
};

const fillUsernameForm = (modal: HTMLElement, newUsername: string, password?: string) => {
  fireEvent.change(within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder'), {
    target: { value: newUsername },
  });
  if (password !== undefined) {
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: password },
    });
  }
};

const authSubmitButton = (modal: HTMLElement) =>
  within(modal).getByRole('button', { name: 'settings.webui.changeUsername' });

const openQrConfirm = async () => {
  fireEvent.click(await screen.findByTestId('webui-qr-generate'));
  return screen.findByTestId('aion-modal');
};

const submitQrPassword = (modal: HTMLElement, password: string) => {
  fireEvent.change(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
    target: { value: password },
  });
  fireEvent.click(within(modal).getByTestId('modal-ok'));
};

describe('WebuiModalContent auth-mode username change', () => {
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

  it('shows the auth rename form with current username, password field and relogin notice', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);

    const modal = await openUsernameModal('settings.webui.changeUsername');
    expect(modal).toHaveAttribute('data-title', 'settings.webui.changeUsername');
    expect(within(modal).getByText('settings.webui.currentUsername')).toBeInTheDocument();
    expect(within(modal).getByTestId('change-username-current')).toHaveTextContent('admin');
    expect(
      (within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder') as HTMLInputElement).value
    ).toBe('admin');
    expect(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder')).toBeInTheDocument();
    expect(within(modal).getByText('settings.webui.usernameChangeReloginNotice')).toBeInTheDocument();
    expect(within(modal).getByText('settings.webui.usernameSameAsCurrent')).toBeInTheDocument();
    expect(authSubmitButton(modal)).toBeDisabled();
  });

  it('keeps the local-mode rename modal unchanged', async () => {
    mocks.getStatus.mockResolvedValue(localStatus);
    mocks.changeUsername.mockResolvedValue({ username: 'admin2' });
    render(<WebuiModalContent />);

    const modal = await openUsernameModal('settings.webui.editUsernameTooltip');
    expect(modal).toHaveAttribute('data-title', 'settings.webui.setNewUsername');
    expect(within(modal).queryByText('settings.webui.currentUsername')).not.toBeInTheDocument();
    expect(within(modal).queryByPlaceholderText('settings.webui.currentPasswordPlaceholder')).not.toBeInTheDocument();
    expect(within(modal).queryByText('settings.webui.usernameChangeReloginNotice')).not.toBeInTheDocument();

    fillUsernameForm(modal, 'admin2');
    fireEvent.click(within(modal).getByRole('button', { name: 'common.confirm' }));
    await waitFor(() => expect(mocks.changeUsername).toHaveBeenCalledWith({ newUsername: 'admin2' }));
    expect(mocks.changeUsernameAuth).not.toHaveBeenCalled();
    await waitFor(() => expect(Message.success).toHaveBeenCalledWith('settings.webui.usernameChanged'));
    expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument();
  });

  it.each([
    ['', 'settings.webui.newUsernameRequired'],
    ['ab', 'settings.webui.usernameMinLength'],
    ['a'.repeat(33), 'settings.webui.usernameMaxLength'],
    ['ab c', 'settings.webui.usernameFormatError'],
    ['_ab', 'settings.webui.usernameEdgeError'],
    ['ab-', 'settings.webui.usernameEdgeError'],
  ])('validates new username %j to %s without calling the backend', async (value, key) => {
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder'), {
      target: { value: 'OldPass1' },
    });
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder'), {
      target: { value },
    });
    fireEvent.click(authSubmitButton(modal));
    await waitFor(() => expect(within(modal).getByText(key)).toBeInTheDocument());
    expect(mocks.changeUsernameAuth).not.toHaveBeenCalled();
  });

  it('requires the current password in the auth rename form', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fireEvent.change(within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder'), {
      target: { value: 'admin2' },
    });
    fireEvent.click(authSubmitButton(modal));
    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordRequired')).toBeInTheDocument());
    expect(mocks.changeUsernameAuth).not.toHaveBeenCalled();
  });

  it('shows the same-username hint, disables submit, and re-enables after editing', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    const input = within(modal).getByPlaceholderText('settings.webui.newUsernamePlaceholder') as HTMLInputElement;

    expect(within(modal).getByText('settings.webui.usernameSameAsCurrent')).toBeInTheDocument();
    expect(authSubmitButton(modal)).toBeDisabled();
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
    expect(mocks.changeUsernameAuth).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'admin2' } });
    await waitFor(() => expect(within(modal).queryByTestId('username-same-hint')).not.toBeInTheDocument());
    await waitFor(() => expect(authSubmitButton(modal)).not.toBeDisabled());
  });

  it('submits changeUsernameAuth and switches to the blocking relogin step', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockResolvedValue({ username: 'admin2' });
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');

    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() =>
      expect(mocks.changeUsernameAuth).toHaveBeenCalledWith({ currentPassword: 'OldPass1', newUsername: 'admin2' })
    );
    expect(mocks.changeUsername).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByTestId('aion-modal')).toHaveAttribute(
        'data-title',
        'settings.webui.usernameChangedReloginTitle'
      )
    );
    const reloginModal = screen.getByTestId('aion-modal');
    expect(within(reloginModal).getByTestId('relogin-username')).toHaveTextContent('admin2');
    expect(within(reloginModal).getByText(/settings\.webui\.usernameChangedReloginDesc/)).toBeInTheDocument();
    expect(within(reloginModal).getByTestId('go-to-login')).toHaveTextContent('settings.webui.goToLogin');
    expect(within(reloginModal).queryByText('common.cancel')).not.toBeInTheDocument();
    expect(within(reloginModal).queryByTestId('modal-close')).not.toBeInTheDocument();
    expect(reloginModal).toHaveAttribute('data-mask-closable', 'false');
    expect(reloginModal).toHaveAttribute('data-esc-to-exit', 'false');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('aion-modal')).toHaveAttribute(
      'data-title',
      'settings.webui.usernameChangedReloginTitle'
    );

    expect(Message.error).not.toHaveBeenCalled();
    for (const call of [...vi.mocked(Message.error).mock.calls, ...consoleError.mock.calls]) {
      expect(JSON.stringify(call)).not.toContain('OldPass1');
    }
    consoleError.mockRestore();
  });

  it('goes to login: clears cache, logs out, hints the new username, and updates remembered username only', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockResolvedValue({ username: 'admin2' });
    localStorage.setItem('rememberMe', 'true');
    localStorage.setItem('rememberedUsername', obfuscate('admin'));
    localStorage.setItem('rememberedPassword', obfuscate('OldPass1'));
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));
    const goButton = await screen.findByTestId('go-to-login');

    fireEvent.click(goButton);
    fireEvent.click(goButton);

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true }));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.logout).toHaveBeenCalledTimes(1);
    expect(consumePostRenameLoginHint()).toBe('admin2');
    expect(deobfuscate(localStorage.getItem('rememberedUsername') ?? '')).toBe('admin2');
    expect(deobfuscate(localStorage.getItem('rememberedPassword') ?? '')).toBe('OldPass1');
  });

  it('does not touch remembered credentials when remember me is off', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockResolvedValue({ username: 'admin2' });
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));
    fireEvent.click(await screen.findByTestId('go-to-login'));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true }));
    expect(localStorage.getItem('rememberedUsername')).toBeNull();
    expect(localStorage.getItem('rememberedPassword')).toBeNull();
  });

  it('treats a 200 response with the unchanged username as a no-op without logging out', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockResolvedValue({ username: 'admin' });
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'Admin', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() => expect(Message.info).toHaveBeenCalledWith('settings.webui.usernameSameAsCurrent'));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    expect(mocks.logout).not.toHaveBeenCalled();
    expect(mocks.clearAuthCache).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen.queryByText('settings.webui.usernameChangedReloginTitle')).not.toBeInTheDocument();
  });

  it('maps wrong current password to a cleared, focused field error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockRejectedValue(fakeBackendError(401, 'Current password is incorrect'));
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'WrongPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument());
    const passwordInput = within(modal).getByPlaceholderText(
      'settings.webui.currentPasswordPlaceholder'
    ) as HTMLInputElement;
    await waitFor(() => expect(passwordInput.value).toBe(''));
    await waitFor(() => expect(document.activeElement).toBe(passwordInput));
    expect(Message.error).not.toHaveBeenCalled();
    expect(screen.getByTestId('aion-modal')).toHaveAttribute('data-title', 'settings.webui.changeUsername');
    consoleError.mockRestore();
  });

  it('maps 409 conflict to the username field and keeps the password for retry', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockRejectedValue(fakeBackendError(409, 'Conflict', 'CONFLICT'));
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'taken', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() => expect(within(modal).getByText('settings.webui.usernameTaken')).toBeInTheDocument());
    const passwordInput = within(modal).getByPlaceholderText(
      'settings.webui.currentPasswordPlaceholder'
    ) as HTMLInputElement;
    expect(passwordInput.value).toBe('OldPass1');
    consoleError.mockRestore();
  });

  it('maps 400 to usernameInvalid', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockRejectedValue(fakeBackendError(400, 'Invalid username', 'BAD_REQUEST'));
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() => expect(within(modal).getByText('settings.webui.usernameInvalid')).toBeInTheDocument());
    consoleError.mockRestore();
  });

  it.each([
    [429, 'Too many requests', 'RATE_LIMITED', 'settings.webui.tooManyAttempts'],
    [403, 'CSRF token validation failed', 'CSRF_INVALID', 'settings.webui.csrfError'],
    [
      403,
      'Usernames of external accounts cannot be changed here',
      'FORBIDDEN',
      'settings.webui.externalAccountUnsupported',
    ],
    [500, 'Internal error', 'INTERNAL_ERROR', 'settings.webui.usernameChangeFailed'],
  ])('maps banner error %i %s to %s', async (status, message, code, expectedKey) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockRejectedValue(fakeBackendError(status, message, code));
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() => expect(within(modal).getByText(expectedKey)).toBeInTheDocument());
    expect(within(modal).queryByText('settings.webui.currentPasswordIncorrect')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it('maps a non-password 401 to session invalidation and redirects to login', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockRejectedValue(fakeBackendError(401, 'Token expired'));
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));

    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
    expect(mocks.clearAuthCache).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith('/login', { replace: true });
    expect(screen.queryByText('settings.webui.currentPasswordIncorrect')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });

  it('prevents duplicate submits while loading and resets on close/reopen', async () => {
    let resolveSubmit: ((value: { username: string }) => void) | undefined;
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.changeUsernameAuth.mockImplementation(
      () =>
        new Promise<{ username: string }>((resolve) => {
          resolveSubmit = resolve;
        })
    );
    render(<WebuiModalContent />);
    const modal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(modal, 'admin2', 'OldPass1');
    fireEvent.click(authSubmitButton(modal));
    await waitFor(() => expect(mocks.changeUsernameAuth).toHaveBeenCalledTimes(1));
    fireEvent.click(authSubmitButton(modal));
    expect(mocks.changeUsernameAuth).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSubmit?.({ username: 'admin2' });
      await Promise.resolve();
    });
    await screen.findByTestId('go-to-login');
    cleanup();

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.changeUsernameAuth.mockReset().mockRejectedValue(fakeBackendError(401, 'Current password is incorrect'));
    render(<WebuiModalContent />);
    const secondModal = await openUsernameModal('settings.webui.changeUsername');
    fillUsernameForm(secondModal, 'admin2', 'WrongPass1');
    fireEvent.click(authSubmitButton(secondModal));
    await waitFor(() =>
      expect(within(secondModal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument()
    );
    fireEvent.click(within(secondModal).getByRole('button', { name: 'common.cancel' }));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    const reopened = await openUsernameModal('settings.webui.changeUsername');
    expect(within(reopened).queryByText('settings.webui.currentPasswordIncorrect')).not.toBeInTheDocument();
    expect(
      (within(reopened).getByPlaceholderText('settings.webui.currentPasswordPlaceholder') as HTMLInputElement).value
    ).toBe('');
    consoleError.mockRestore();
  });
});

describe('WebuiModalContent auth-mode QR login', () => {
  it('hides the auth QR section when WebUI is stopped', async () => {
    mocks.getStatus.mockResolvedValue({ ...authStatus, running: false });
    render(<WebuiModalContent />);
    await screen.findByText('settings.webui.loginInfo');
    expect(screen.queryByText('settings.webui.qrLogin')).not.toBeInTheDocument();
    expect(screen.queryByTestId('webui-qr-generate')).not.toBeInTheDocument();
  });

  it('requires the current password in the confirm modal before generating', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    expect(modal).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
    expect(within(modal).getByText('settings.webui.qrConfirmPasswordDesc')).toBeInTheDocument();
    expect(within(modal).getByTestId('modal-ok')).toHaveTextContent('settings.webui.qrConfirmSubmit');

    fireEvent.click(within(modal).getByTestId('modal-ok'));
    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordRequired')).toBeInTheDocument());
    expect(mocks.generateQRTokenAuth).not.toHaveBeenCalled();
    expect(mocks.generateQRToken).not.toHaveBeenCalled();
  });

  it('generates a QR code, shows link/countdown/copy/validity hint and uses localUrl', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok123', expires_at_ms: Date.now() + 300000 });
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');

    await waitFor(() => expect(mocks.generateQRTokenAuth).toHaveBeenCalledWith({ currentPassword: 'OldPass1' }));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    expect(await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' })).toBeInTheDocument();
    const url = 'http://localhost:25808/qr-login?token=tok123';
    expect(screen.getByTitle(url)).toHaveTextContent(url);
    expect(screen.getByTestId('webui-qr-countdown').textContent).toContain('settings.webui.qrExpiresIn');
    expect(screen.getByTestId('webui-qr-countdown').textContent).toContain('05:00');
    expect(screen.getByText('settings.webui.qrAuthValidityHint')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'settings.webui.copyQrLink' }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(url);
    expect(Message.success).toHaveBeenCalledWith('common.copySuccess');
  });

  it('uses networkUrl as the QR link base when allowRemote is enabled', async () => {
    mocks.getStatus.mockResolvedValue({
      ...authStatus,
      allowRemote: true,
      networkUrl: 'http://192.168.1.10:25808',
    });
    mocks.generateQRTokenAuth.mockResolvedValue({ token: 'toknet', expires_at_ms: Date.now() + 300000 });
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    const url = 'http://192.168.1.10:25808/qr-login?token=toknet';
    await waitFor(() => expect(screen.getByTitle(url)).toBeInTheDocument());
  });

  it('ticks the countdown while valid', async () => {
    // The countdown reads Date.now() and ticks once a second; fake the clock so
    // the assertion runs deterministically without a real 1.5s+ wait.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      const now = Date.now();
      mocks.getStatus.mockResolvedValue(authStatus);
      mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok123', expires_at_ms: now + 5000 });
      render(<WebuiModalContent />);
      const modal = await openQrConfirm();
      submitQrPassword(modal, 'OldPass1');
      const countdown = await screen.findByTestId('webui-qr-countdown');
      expect(countdown.textContent).toContain('00:05');
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      expect(screen.getByTestId('webui-qr-countdown').textContent).toContain('00:04');
    } finally {
      vi.useRealTimers();
    }
  });

  it('expires: hides QR/link and offers regenerate', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      const now = Date.now();
      mocks.getStatus.mockResolvedValue(authStatus);
      mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok-exp', expires_at_ms: now + 300 });
      render(<WebuiModalContent />);
      const modal = await openQrConfirm();
      submitQrPassword(modal, 'OldPass1');
      await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' });

      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      await waitFor(() => expect(screen.getByText('settings.webui.qrExpired')).toBeInTheDocument());
      expect(screen.getByText('settings.webui.qrExpiredDesc')).toBeInTheDocument();
      expect(screen.getByText('settings.webui.qrRegenerate')).toBeInTheDocument();
      expect(screen.queryByRole('img', { name: 'settings.webui.qrLoginTitle' })).not.toBeInTheDocument();
      expect(screen.queryByText(/qr-login\?token=/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'settings.webui.copyQrLink' })).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('regenerates from the expired state only after confirming the password again', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      const now = Date.now();
      mocks.getStatus.mockResolvedValue(authStatus);
      mocks.generateQRTokenAuth
        .mockResolvedValueOnce({ token: 'tok-first', expires_at_ms: now + 300 })
        .mockResolvedValueOnce({ token: 'tok-second', expires_at_ms: now + 300000 });
      render(<WebuiModalContent />);
      const modal = await openQrConfirm();
      submitQrPassword(modal, 'OldPass1');
      await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' });
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
      await screen.findByText('settings.webui.qrExpired');

      fireEvent.click(screen.getByText('settings.webui.qrRegenerate'));
      const confirm = await screen.findByTestId('aion-modal');
      expect(confirm).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
      expect(mocks.generateQRTokenAuth).toHaveBeenCalledTimes(1);
      submitQrPassword(confirm, 'OldPass1');
      await waitFor(() =>
        expect(screen.getByTitle('http://localhost:25808/qr-login?token=tok-second')).toBeInTheDocument()
      );
      expect(mocks.generateQRTokenAuth).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('refresh from generated keeps the old QR when cancelled and replaces it on success', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth
      .mockResolvedValueOnce({ token: 'tok-old', expires_at_ms: Date.now() + 300000 })
      .mockResolvedValueOnce({ token: 'tok-new', expires_at_ms: Date.now() + 300000 });
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await screen.findByTitle('http://localhost:25808/qr-login?token=tok-old');

    fireEvent.click(screen.getByRole('button', { name: 'settings.webui.refreshQr' }));
    const confirm = await screen.findByTestId('aion-modal');
    expect(mocks.generateQRTokenAuth).toHaveBeenCalledTimes(1);
    fireEvent.click(within(confirm).getByTestId('modal-cancel'));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    expect(screen.getByTitle('http://localhost:25808/qr-login?token=tok-old')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'settings.webui.refreshQr' }));
    const confirmAgain = await screen.findByTestId('aion-modal');
    submitQrPassword(confirmAgain, 'OldPass1');
    await waitFor(() => expect(screen.getByTitle('http://localhost:25808/qr-login?token=tok-new')).toBeInTheDocument());
  });

  it('clears the password on cancel and reopen', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    const input = within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'OldPass1' } });
    fireEvent.click(within(modal).getByTestId('modal-cancel'));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    const reopened = await openQrConfirm();
    expect(
      (within(reopened).getByPlaceholderText('settings.webui.currentPasswordPlaceholder') as HTMLInputElement).value
    ).toBe('');
  });

  it('maps wrong password to a cleared, focused field error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockRejectedValue(fakeBackendError(401, 'Current password is incorrect'));
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'WrongPass1');

    await waitFor(() => expect(within(modal).getByText('settings.webui.currentPasswordIncorrect')).toBeInTheDocument());
    const input = within(modal).getByPlaceholderText('settings.webui.currentPasswordPlaceholder') as HTMLInputElement;
    await waitFor(() => expect(input.value).toBe(''));
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(screen.getByTestId('aion-modal')).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
    consoleError.mockRestore();
  });

  it.each([
    [400, 'Current password is required', 'BAD_REQUEST', 'settings.webui.currentPasswordRequired'],
    [429, 'Too many requests', 'RATE_LIMITED', 'settings.webui.tooManyAttempts'],
    [403, 'CSRF token validation failed', 'CSRF_INVALID', 'settings.webui.csrfError'],
    [
      403,
      'QR login tokens can only be generated for local accounts',
      'FORBIDDEN',
      'settings.webui.externalAccountUnsupported',
    ],
    [500, 'Internal error', 'INTERNAL_ERROR', 'settings.webui.qrGenerateFailed'],
  ])('maps QR confirm error %i %s to %s', async (status, message, code, expectedKey) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockRejectedValue(fakeBackendError(status, message, code));
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');

    await waitFor(() => expect(within(modal).getByText(expectedKey)).toBeInTheDocument());
    expect(within(modal).getByTestId('modal-ok')).not.toBeDisabled();
    expect(screen.getByTestId('aion-modal')).toHaveAttribute('data-title', 'settings.webui.qrConfirmPasswordTitle');
    consoleError.mockRestore();
  });

  it('treats a response without a token as qrGenerateFailed', async () => {
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockResolvedValue({ token: '', expires_at_ms: Date.now() + 300000 });
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');

    await waitFor(() => expect(within(modal).getByText('settings.webui.qrGenerateFailed')).toBeInTheDocument());
    expect(screen.queryByRole('img', { name: 'settings.webui.qrLoginTitle' })).not.toBeInTheDocument();
  });

  it('discards an in-flight response after the confirm modal is closed', async () => {
    let resolveToken: ((value: { token: string; expires_at_ms: number }) => void) | undefined;
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockImplementation(
      () =>
        new Promise<{ token: string; expires_at_ms: number }>((resolve) => {
          resolveToken = resolve;
        })
    );
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await waitFor(() => expect(mocks.generateQRTokenAuth).toHaveBeenCalled());
    fireEvent.click(within(modal).getByTestId('modal-cancel'));
    await waitFor(() => expect(screen.queryByTestId('aion-modal')).not.toBeInTheDocument());
    await act(async () => {
      resolveToken?.({ token: 'tok-late', expires_at_ms: Date.now() + 300000 });
      await Promise.resolve();
    });
    expect(screen.queryByRole('img', { name: 'settings.webui.qrLoginTitle' })).not.toBeInTheDocument();
    expect(screen.queryByText(/tok-late/)).not.toBeInTheDocument();
  });

  it('clears QR state and timers when WebUI stops and on unmount', async () => {
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
    let statusHandler: ((data: { running: boolean }) => void) | undefined;
    mocks.statusChangedOn.mockImplementation((handler: (data: { running: boolean }) => void) => {
      statusHandler = handler;
      return () => {};
    });
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockResolvedValue({ token: 'tok-clean', expires_at_ms: Date.now() + 300000 });
    const { unmount } = render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' });

    await act(async () => {
      statusHandler?.({ running: false });
      await Promise.resolve();
    });
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'settings.webui.qrLoginTitle' })).not.toBeInTheDocument()
    );
    expect(clearIntervalSpy).toHaveBeenCalled();

    clearIntervalSpy.mockClear();
    mocks.statusChangedOn.mockReturnValue(() => {});
    cleanup();
    mocks.getStatus.mockResolvedValue(authStatus);
    render(<WebuiModalContent />);
    const modal2 = await openQrConfirm();
    submitQrPassword(modal2, 'OldPass1');
    await screen.findByRole('img', { name: 'settings.webui.qrLoginTitle' });
    unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });

  it('does not leak the QR token through Message or console calls', async () => {
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.getStatus.mockResolvedValue(authStatus);
    mocks.generateQRTokenAuth.mockResolvedValue({ token: 'SECRET-TOKEN-999', expires_at_ms: Date.now() + 300000 });
    render(<WebuiModalContent />);
    const modal = await openQrConfirm();
    submitQrPassword(modal, 'OldPass1');
    await screen.findByTitle(/SECRET-TOKEN-999/);
    const args = [
      ...vi.mocked(Message.success).mock.calls,
      ...vi.mocked(Message.error).mock.calls,
      ...vi.mocked(Message.info).mock.calls,
      ...consoleLog.mock.calls,
      ...consoleError.mock.calls,
    ];
    for (const call of args) {
      expect(JSON.stringify(call)).not.toContain('SECRET-TOKEN-999');
      expect(JSON.stringify(call)).not.toContain('OldPass1');
    }
    consoleLog.mockRestore();
    consoleError.mockRestore();
  });
});
