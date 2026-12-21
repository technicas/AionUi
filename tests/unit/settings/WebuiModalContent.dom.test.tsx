/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  statusChangedOn: vi.fn(() => () => {}),
  start: vi.fn(),
  stop: vi.fn(),
  changePassword: vi.fn(),
  changePasswordAuth: vi.fn(),
  changeUsername: vi.fn(),
  generateQRToken: vi.fn(),
  openExternal: vi.fn(),
  configGet: vi.fn(),
  configSet: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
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
    title,
  }: {
    visible: boolean;
    children: React.ReactNode;
    onOk?: () => void;
    title?: React.ReactNode;
  }) =>
    visible ? (
      <div data-testid='aion-modal' data-title={typeof title === 'string' ? title : undefined}>
        {children}
        <button type='button' data-testid='modal-ok' onClick={onOk}>
          OK
        </button>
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
    generateQRToken: { invoke: mocks.generateQRToken },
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
    mocks.generateQRToken.mockReset();
    vi.mocked(Message.success).mockClear();
    vi.mocked(Message.error).mockClear();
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

  it('hides username editing and QR login when the backend runs in auth mode', async () => {
    mocks.getStatus.mockResolvedValue({
      ...baseStatus,
      allowRemote: true,
      networkUrl: 'http://192.168.1.10:25808',
      authMode: true,
    });
    mocks.generateQRToken.mockResolvedValue({ token: 'tok', expires_at_ms: Date.now() + 300000 });

    render(<WebuiModalContent />);

    await screen.findByRole('button', { name: 'settings.webui.changePassword' });

    expect(screen.queryByRole('button', { name: 'settings.webui.editUsernameTooltip' })).not.toBeInTheDocument();
    expect(screen.queryByText('settings.webui.qrLogin')).not.toBeInTheDocument();
    expect(mocks.generateQRToken).not.toHaveBeenCalled();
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
