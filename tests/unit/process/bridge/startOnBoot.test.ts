/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 回归测试（上游 #4281）：Windows「开机启动」开关关不掉。
 *
 * 两个缺陷叠加：
 *  1. 读取状态把 `openAtLogin || executableWillLaunchAtLogin` 简单 OR。后者按 Electron 文档
 *     忽略 `args`，只要该可执行文件以**任意**参数设为登录启动就为 true；于是关掉我们这条
 *     `--start-on-boot` 条目后，状态仍可能显示开启。
 *  2. 关闭时仍传 `enabled: true`。Electron 文档：`enabled` 改的是 startup approved 注册表键，
 *     默认 true；关闭时传 true 会把条目留在「已禁用但仍注册」的形态，读回继续为真。
 *
 * Regression for upstream #4281: the Windows start-on-boot toggle could not be turned off.
 * `getStartOnBootStatus` OR-ed `openAtLogin` with `executableWillLaunchAtLogin` (which ignores
 * `args` by design), and `setLoginItemSettings` passed `enabled: true` even when disabling —
 * Electron's `enabled` controls the startup-approved registry key and defaults to true.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const electronMocks = vi.hoisted(() => ({
  app: {
    isPackaged: true,
    getLoginItemSettings: vi.fn(),
    setLoginItemSettings: vi.fn(),
  },
  session: { fromPartition: vi.fn() },
}));

vi.mock('electron', () => ({ app: electronMocks.app, session: electronMocks.session }));
vi.mock('@/common', () => ({ ipcBridge: { application: {} } }));
vi.mock('@/common/config/constants', () => ({ BROWSER_SESSION_PARTITION: 'persist:test' }));
vi.mock('@process/utils/initStorage', () => ({ ProcessConfig: { set: vi.fn() }, getSystemDir: vi.fn() }));
vi.mock('@process/utils/zoom', () => ({ getZoomFactor: vi.fn(), setZoomFactor: vi.fn() }));
vi.mock('@process/utils/configureChromium', () => ({ getCdpStatus: vi.fn(), updateCdpConfig: vi.fn() }));
vi.mock('@process/utils/cdpBridgeRegistry', () => ({ getCdpBridgeHandle: vi.fn() }));
vi.mock('@process/utils/gpuRecovery', () => ({ getGpuStatus: vi.fn(), setGpuUserOverride: vi.fn() }));
vi.mock('@process/bridge/applicationBridgeCore', () => ({ initApplicationBridgeCore: vi.fn() }));
vi.mock('@process/bridge/restartApplication', () => ({ restartApplication: vi.fn() }));

import { getStartOnBootStatus, setStartOnBootEnabled } from '@process/bridge/applicationBridge';

const originalPlatform = process.platform;

describe('start-on-boot toggle (#4281)', () => {
  beforeEach(() => {
    Object.defineProperty(process, 'platform', { configurable: true, value: 'win32' });
    electronMocks.app.isPackaged = true;
    electronMocks.app.getLoginItemSettings.mockReset();
    electronMocks.app.setLoginItemSettings.mockReset();
  });

  afterEach(() => {
    Object.defineProperty(process, 'platform', { configurable: true, value: originalPlatform });
  });

  it('reports disabled when openAtLogin is false even if some other login entry exists', () => {
    /**
     * executableWillLaunchAtLogin 明确忽略 args（Electron 文档）：它表示「该 exe 会以任意参数
     * 随登录启动」。拿它 OR 进来会让关闭后的开关弹回开启——这正是 #4281。
     *
     * executableWillLaunchAtLogin explicitly ignores `args`, so OR-ing it back in makes the
     * toggle bounce back on after a disable — the reported #4281 behaviour.
     */
    electronMocks.app.getLoginItemSettings.mockReturnValue({
      openAtLogin: false,
      executableWillLaunchAtLogin: true,
    });

    expect(getStartOnBootStatus().enabled).toBe(false);
  });

  it('does not pass enabled:true when turning the item off', () => {
    electronMocks.app.getLoginItemSettings.mockReturnValue({ openAtLogin: true, executableWillLaunchAtLogin: true });

    setStartOnBootEnabled(false);

    expect(electronMocks.app.setLoginItemSettings).toHaveBeenCalledTimes(1);
    const settings = electronMocks.app.setLoginItemSettings.mock.calls[0][0];
    expect(settings.openAtLogin).toBe(false);
    expect(settings.enabled).not.toBe(true);
    // args 必须保留：关闭时要精确命中我们这条 --start-on-boot 注册表条目。
    // args must stay so the disable targets our --start-on-boot registry entry.
    expect(settings.args).toEqual(['--start-on-boot']);
  });

  it('stays off after an on → off round trip', () => {
    let openAtLogin = false;
    let approved = false;
    electronMocks.app.getLoginItemSettings.mockImplementation(() => ({
      openAtLogin,
      executableWillLaunchAtLogin: openAtLogin,
    }));
    electronMocks.app.setLoginItemSettings.mockImplementation(
      (settings: { openAtLogin?: boolean; enabled?: boolean }) => {
        openAtLogin = Boolean(settings.openAtLogin);
        approved = settings.enabled ?? true;
      }
    );

    expect(setStartOnBootEnabled(true).enabled).toBe(true);
    expect(approved).toBe(true);

    expect(setStartOnBootEnabled(false).enabled).toBe(false);
    expect(approved).toBe(false);
    expect(openAtLogin).toBe(false);
  });
});
