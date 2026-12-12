/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isBackendHttpError } from '@/common/adapter/httpBridge';

/**
 * 换 Leader 失败的展示分类：
 * - `alreadyLeader`：后端 400 `TEAM_ALREADY_LEADER`（该成员本来就是 Leader）
 * - `busy`：409 冲突——活动 run / attach 中（`TEAM_MEMBER_BUSY`）或正在移除
 *   （`TEAM_MEMBER_REMOVING`）；其它 409 也按“运行中”处理
 * - `failed`：其余错误
 *
 * Leader-swap failure buckets: 400 TEAM_ALREADY_LEADER, 409 conflicts (busy/removing/any
 * other 409 treated as "team is running"), and everything else.
 */
export type LeaderSwapErrorKind = 'alreadyLeader' | 'busy' | 'failed';

export function isLeaderSwapConflict(error: unknown): boolean {
  if (!isBackendHttpError(error)) return false;
  return (
    error.status === 409 ||
    error.code === 'CONFLICT' ||
    error.code === 'TEAM_MEMBER_BUSY' ||
    error.code === 'TEAM_MEMBER_REMOVING' ||
    error.code === 'TEAM_RUN_ACTIVE'
  );
}

export function classifyLeaderSwapError(error: unknown): LeaderSwapErrorKind {
  if (!isBackendHttpError(error)) return 'failed';
  if (error.code === 'TEAM_ALREADY_LEADER') return 'alreadyLeader';
  if (isLeaderSwapConflict(error)) return 'busy';
  return 'failed';
}
