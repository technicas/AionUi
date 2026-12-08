/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IChannelPluginStatus } from '@/common/types/channel/channel';

const { testPluginMock, enablePluginMock } = vi.hoisted(() => ({
  testPluginMock: vi.fn(),
  enablePluginMock: vi.fn(),
}));

vi.mock('@/common/adapter/ipcBridge', () => ({
  channel: {
    testPlugin: { invoke: testPluginMock },
    enablePlugin: { invoke: enablePluginMock },
    getPluginStatus: { invoke: vi.fn().mockResolvedValue([]) },
    getPendingPairings: { invoke: vi.fn().mockResolvedValue([]) },
    getAuthorizedUsers: { invoke: vi.fn().mockResolvedValue([]) },
    getPlatformSettings: { invoke: vi.fn().mockResolvedValue({}) },
    setAssistantSetting: { invoke: vi.fn().mockResolvedValue(undefined) },
    pairingRequested: { on: () => () => {} },
    userAuthorized: { on: () => () => {} },
  },
  assistants: { list: { invoke: vi.fn().mockResolvedValue([]) } },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback ?? key,
    i18n: { language: 'en-US' },
  }),
}));

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return Object.assign({}, actual, {
    Message: Object.assign({}, actual.Message, { success: vi.fn(), error: vi.fn(), warning: vi.fn() }),
  });
});

vi.mock('@/renderer/utils/platform', () => ({ openExternalUrl: vi.fn() }));
vi.mock('@/renderer/pages/conversation/platforms/gemini/GoogleModelSelector', () => ({
  default: () => null,
}));

import LarkConfigForm from '@/renderer/components/settings/SettingsModal/contents/channels/LarkConfigForm';

const status = (overrides: Partial<IChannelPluginStatus> = {}): IChannelPluginStatus => ({
  id: 'lark',
  type: 'lark',
  name: 'Lark',
  enabled: false,
  connected: false,
  activeUsers: 0,
  hasToken: false,
  ...overrides,
});

const fillCredentials = () => {
  fireEvent.change(screen.getByPlaceholderText('cli_xxxxxxxxxx'), { target: { value: 'cli_test' } });
  const secret = document.querySelector('input[type="password"]') as HTMLInputElement;
  fireEvent.change(secret, { target: { value: 'secret_test' } });
};

const clickTest = () => fireEvent.click(screen.getByRole('button', { name: 'Test & Connect' }));

beforeEach(() => {
  testPluginMock.mockReset().mockResolvedValue({ success: true });
  enablePluginMock.mockReset().mockResolvedValue(undefined);
});

describe('LarkConfigForm region', () => {
  it('defaults to Feishu in both the test and enable requests', async () => {
    render(<LarkConfigForm pluginStatus={status()} modelSelection={{}} onStatusChange={vi.fn()} />);

    fillCredentials();
    clickTest();

    await waitFor(() => expect(testPluginMock).toHaveBeenCalledTimes(1));
    expect(testPluginMock.mock.calls[0][0].extra_config.domain).toBe('feishu');
    await waitFor(() => expect(enablePluginMock).toHaveBeenCalledTimes(1));
    expect(enablePluginMock.mock.calls[0][0].config.credentials.domain).toBe('feishu');
  });

  it('sends lark after choosing it in the region dropdown', async () => {
    render(<LarkConfigForm pluginStatus={status()} modelSelection={{}} onStatusChange={vi.fn()} />);

    const selectView = document.querySelector('.arco-select-view');
    expect(selectView).not.toBeNull();
    fireEvent.click(selectView as Element);
    const option = await screen.findByText('Lark (International)');
    fireEvent.click(option);

    fillCredentials();
    clickTest();

    await waitFor(() => expect(testPluginMock).toHaveBeenCalledTimes(1));
    expect(testPluginMock.mock.calls[0][0].extra_config.domain).toBe('lark');
    await waitFor(() => expect(enablePluginMock).toHaveBeenCalledTimes(1));
    expect(enablePluginMock.mock.calls[0][0].config.credentials.domain).toBe('lark');
  });

  it('restores Lark from the plugin status and sends lark in both requests', async () => {
    render(<LarkConfigForm pluginStatus={status({ domain: 'lark' })} modelSelection={{}} onStatusChange={vi.fn()} />);

    fillCredentials();
    clickTest();

    await waitFor(() => expect(testPluginMock).toHaveBeenCalledTimes(1));
    expect(testPluginMock.mock.calls[0][0].extra_config.domain).toBe('lark');
    await waitFor(() => expect(enablePluginMock).toHaveBeenCalledTimes(1));
    expect(enablePluginMock.mock.calls[0][0].config.credentials.domain).toBe('lark');
  });
});
