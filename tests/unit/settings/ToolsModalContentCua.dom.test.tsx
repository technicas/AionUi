/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SettingsTabNavigateProvider } from '@/renderer/components/settings/SettingsModal/settingsViewContext';
import type { CuaDetectionResult } from '@/common/types/cua';

const hooks = vi.hoisted(() => ({
  modelListWithImage: [] as unknown[],
  mcpServers: [] as unknown[],
  saveMcpServers: vi.fn(() => Promise.resolve()),
  getClientBusinessSetting: vi.fn(),
  setClientBusinessSetting: vi.fn(() => Promise.resolve()),
  detectInvoke: vi.fn(),
  toggleServerInvoke: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key }),
}));

vi.mock('@/renderer/components/base/AionScrollArea', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/renderer/components/base/AionSelect', () => {
  const Select = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return { default: Object.assign(Select, { OptGroup: Select, Option: Select }) };
});

vi.mock('@/renderer/components/base/TalkToButlerButton', () => ({
  default: () => <div>TalkToButlerButton</div>,
}));

vi.mock('@/renderer/pages/settings/components/AddMcpServerModal', () => ({
  default: () => null,
}));

vi.mock('@/renderer/pages/settings/ToolsSettings/McpServerItem', () => ({
  default: ({ server }: { server: { name: string } }) => <div data-testid='mcp-item'>{server.name}</div>,
}));

vi.mock('@/renderer/hooks/agent/useConfigModelListWithImage', () => ({
  default: () => ({ modelListWithImage: hooks.modelListWithImage }),
}));

vi.mock('@/renderer/hooks/mcp', () => ({
  useMcpServers: () => ({
    mcpServers: hooks.mcpServers,
    extensionMcpServers: [],
    saveMcpServers: hooks.saveMcpServers,
    setMcpServers: vi.fn(),
    isMcpServersLoading: false,
  }),
  useMcpConnection: () => ({ testingServers: {}, handleTestMcpConnection: vi.fn(), handleTestMcpConnections: vi.fn() }),
  useMcpModal: () => ({
    showMcpModal: false,
    editingMcpServer: undefined,
    deleteConfirmVisible: false,
    serverToDelete: undefined,
    mcpCollapseKey: [],
    showAddMcpModal: vi.fn(),
    showEditMcpModal: vi.fn(),
    hideMcpModal: vi.fn(),
    showDeleteConfirm: vi.fn(),
    hideDeleteConfirm: vi.fn(),
    toggleServerCollapse: vi.fn(),
  }),
  useMcpServerCRUD: () => ({
    handleAddMcpServer: vi.fn(),
    handleBatchImportMcpServers: vi.fn(),
    handleEditMcpServer: vi.fn(),
    handleDeleteMcpServer: vi.fn(),
  }),
  useMcpOAuth: () => ({
    oauthStatus: {},
    loggingIn: {},
    checkOAuthStatus: vi.fn(),
    markLoginRequired: vi.fn(),
    clearLoginRequired: vi.fn(),
    login: vi.fn(),
  }),
  useMountedMessage: (m: unknown) => m,
}));

vi.mock('@/renderer/services/clientBusinessSettings', () => ({
  getClientBusinessSetting: hooks.getClientBusinessSetting,
  setClientBusinessSetting: hooks.setClientBusinessSetting,
  removeClientBusinessSetting: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/common/adapter/ipcBridge', () => ({
  mcpService: { toggleServer: { invoke: hooks.toggleServerInvoke } },
  cuaService: { detect: { invoke: hooks.detectInvoke } },
}));

import ToolsModalContent from '@/renderer/components/settings/SettingsModal/contents/ToolsModalContent';

const cuaServer = (enabled: boolean) => ({
  id: 'cua-id',
  name: 'aionui-cua',
  description: 'cua',
  enabled,
  builtin: false,
  transport: { type: 'stdio', command: 'node', args: ['/mock/builtin-mcp-cua.js'] },
  original_json: '{}',
  created_at: 1,
  updated_at: 1,
});

const otherServer = {
  id: 'other-id',
  name: 'custom-mcp',
  description: 'custom',
  enabled: true,
  builtin: false,
  transport: { type: 'stdio', command: 'npx', args: ['x'] },
  original_json: '{}',
  created_at: 1,
  updated_at: 1,
};

const detection = (overrides: Partial<CuaDetectionResult>): CuaDetectionResult => ({
  status: 'ok',
  platform: 'win32',
  arch: 'x64',
  minVersion: '0.3.0-rc.2',
  installCommand: 'npm install -g @deepseek-ai/dsh@0.3.0-rc.2',
  version: '0.3.0-rc.2',
  dshBin: 'C:/dsh/lib/bin.js',
  ...overrides,
});

function renderTools() {
  return render(
    <SettingsTabNavigateProvider value={vi.fn()}>
      <ToolsModalContent />
    </SettingsTabNavigateProvider>
  );
}

const getCuaCard = () => screen.getByTestId('cua-capability-card');
const getCuaSwitch = () => within(getCuaCard()).getByRole('switch');

beforeEach(() => {
  hooks.modelListWithImage = [];
  hooks.mcpServers = [cuaServer(false), otherServer];
  hooks.getClientBusinessSetting.mockImplementation(async (key: string) => {
    if (key === 'tools.websearchDefaultMount') return true;
    if (key === 'tools.cuaEnabled') return false;
    return undefined;
  });
  hooks.setClientBusinessSetting.mockClear();
  hooks.saveMcpServers.mockClear();
  hooks.detectInvoke.mockReset();
  hooks.toggleServerInvoke.mockReset();
  hooks.detectInvoke.mockResolvedValue(detection({}));
  hooks.toggleServerInvoke.mockResolvedValue(cuaServer(true));
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  cleanup();
});

describe('ToolsModalContent CUA capability', () => {
  it('hides the built-in CUA row from the MCP server list', async () => {
    renderTools();
    await waitFor(() => expect(screen.getAllByTestId('mcp-item')).toHaveLength(1));
    expect(screen.getByTestId('mcp-item').textContent).toBe('custom-mcp');
  });

  it('defaults to off and shows the detected dsh version when available', async () => {
    renderTools();
    await waitFor(() => expect(getCuaSwitch()).not.toBeDisabled());
    expect(getCuaSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(getCuaCard().textContent).toContain('settings.cuaCapabilityStatusOk');
    expect(getCuaCard().textContent).not.toContain('npm install -g');
  });

  it('disables the switch and shows the install command when dsh is not installed', async () => {
    hooks.detectInvoke.mockResolvedValue(detection({ status: 'not_installed', version: undefined, dshBin: undefined }));
    renderTools();
    await waitFor(() => expect(getCuaCard().textContent).toContain('settings.cuaCapabilityStatusNotInstalled'));
    expect(getCuaSwitch()).toBeDisabled();
    expect(getCuaCard().textContent).toContain('npm install -g @deepseek-ai/dsh@0.3.0-rc.2');
  });

  it('disables the switch and explains version too low', async () => {
    hooks.detectInvoke.mockResolvedValue(detection({ status: 'version_too_low', version: '0.2.9' }));
    renderTools();
    await waitFor(() => expect(getCuaCard().textContent).toContain('settings.cuaCapabilityStatusVersionTooLow'));
    expect(getCuaSwitch()).toBeDisabled();
    expect(getCuaCard().textContent).toContain('npm install -g @deepseek-ai/dsh@0.3.0-rc.2');
  });

  it('disables the switch on unsupported platforms', async () => {
    hooks.detectInvoke.mockResolvedValue(detection({ status: 'platform_unsupported', platform: 'linux' }));
    renderTools();
    await waitFor(() => expect(getCuaCard().textContent).toContain('settings.cuaCapabilityStatusPlatformUnsupported'));
    expect(getCuaSwitch()).toBeDisabled();
  });

  it('persists tools.cuaEnabled and toggles the CUA MCP row when switched on', async () => {
    renderTools();
    await waitFor(() => expect(getCuaSwitch()).not.toBeDisabled());
    fireEvent.click(getCuaSwitch());
    await waitFor(() => expect(hooks.toggleServerInvoke).toHaveBeenCalledWith({ id: 'cua-id' }));
    expect(hooks.setClientBusinessSetting).toHaveBeenCalledWith('tools.cuaEnabled', true);
    expect(hooks.saveMcpServers).toHaveBeenCalled();
    await waitFor(() => expect(getCuaSwitch()).toHaveAttribute('aria-checked', 'true'));
  });

  it('rolls back the switch and setting when toggling the row fails', async () => {
    hooks.toggleServerInvoke.mockRejectedValue(new Error('toggle failed'));
    renderTools();
    await waitFor(() => expect(getCuaSwitch()).not.toBeDisabled());
    fireEvent.click(getCuaSwitch());
    await waitFor(() => expect(hooks.setClientBusinessSetting).toHaveBeenLastCalledWith('tools.cuaEnabled', false));
    await waitFor(() => expect(getCuaSwitch()).toHaveAttribute('aria-checked', 'false'));
  });

  it('keeps the switch operable to turn off an already-enabled CUA when dsh is missing', async () => {
    hooks.mcpServers = [cuaServer(true), otherServer];
    hooks.getClientBusinessSetting.mockImplementation(async (key: string) => {
      if (key === 'tools.websearchDefaultMount') return true;
      if (key === 'tools.cuaEnabled') return true;
      return undefined;
    });
    hooks.detectInvoke.mockResolvedValue(detection({ status: 'not_installed', version: undefined, dshBin: undefined }));
    renderTools();
    await waitFor(() => expect(getCuaCard().textContent).toContain('settings.cuaCapabilityStatusNotInstalled'));
    await waitFor(() => expect(getCuaSwitch()).toHaveAttribute('aria-checked', 'true'));
    expect(getCuaSwitch()).not.toBeDisabled();
  });
});
