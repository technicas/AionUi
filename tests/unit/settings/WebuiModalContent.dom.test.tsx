/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  statusChangedOn: vi.fn(() => () => {}),
  start: vi.fn(),
  stop: vi.fn(),
  changePassword: vi.fn(),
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
  default: () => null,
}));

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
    changeUsername: { invoke: mocks.changeUsername },
    generateQRToken: { invoke: mocks.generateQRToken },
  },
}));

vi.mock('@/common/adapter/httpBridge', () => ({ isBackendHttpError: () => false }));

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

import WebuiModalContent from '@/renderer/components/settings/SettingsModal/contents/WebuiModalContent';

describe('WebuiModalContent remote guard', () => {
  beforeEach(() => {
    mocks.statusChangedOn.mockReset().mockReturnValue(() => {});
    mocks.getStatus.mockReset();
    mocks.configGet
      .mockReset()
      .mockImplementation((key: string) => (key === 'webui.desktop.allowRemote' ? true : undefined));
  });

  afterEach(() => cleanup());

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
});
