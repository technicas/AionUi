/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** 本地 dsh 检测结果（主进程检测 → 渲染进程设置页展示）。 */
export type CuaDetectionStatus = 'ok' | 'not_installed' | 'version_too_low' | 'platform_unsupported' | 'unknown';

export type CuaDetectionResult = {
  status: CuaDetectionStatus;
  platform: string;
  arch: string;
  minVersion: string;
  installCommand: string;
  version?: string;
  dshBin?: string;
};
