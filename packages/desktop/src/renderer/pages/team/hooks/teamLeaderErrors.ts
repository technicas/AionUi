/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isBackendHttpError } from '@/common/adapter/httpBridge';

/**
 * 后端在团队活动 run/lease 期间拒绝换 Leader（HTTP 409）。不同后端实现可能给
 * `CONFLICT`、`TEAM_MEMBER_BUSY` 或 `TEAM_RUN_ACTIVE`，统一按 409 或这些 code 识别。
 *
 * The backend rejects a leader swap while a run/lease is active (HTTP 409). Accept either
 * the status or the known conflict codes so the UI can show the "try when idle" message.
 */
export function isLeaderSwapConflict(error: unknown): boolean {
  if (!isBackendHttpError(error)) return false;
  return (
    error.status === 409 ||
    error.code === 'CONFLICT' ||
    error.code === 'TEAM_MEMBER_BUSY' ||
    error.code === 'TEAM_RUN_ACTIVE'
  );
}
