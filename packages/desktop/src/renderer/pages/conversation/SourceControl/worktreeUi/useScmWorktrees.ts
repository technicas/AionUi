/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Hook-style facade over the store's worktree request functions (P5-1060
 * §1.8/§4.10). Components call `createWorktree` / `removeWorktree` from here
 * instead of reaching into the port directly, so tests can inject a fake
 * implementation as a prop and production always rides the store port.
 */

import { useCallback } from 'react';

import type {
  ScmCreateWorktreeParams,
  ScmCreateWorktreeResult,
  ScmRemoveWorktreeParams,
  ScmRemoveWorktreeResult,
  ScmWorktreeStatusResult,
} from '../scmModel';
import { fetchWorktreeStatus, runCreateWorktree, runRemoveWorktree, type ScmWorktreeOutcome } from '../scmStore';

export type ScmWorktreesApi = {
  createWorktree: (params: ScmCreateWorktreeParams) => Promise<ScmWorktreeOutcome<ScmCreateWorktreeResult>>;
  removeWorktree: (params: ScmRemoveWorktreeParams) => Promise<ScmWorktreeOutcome<ScmRemoveWorktreeResult>>;
  worktreeStatus: (repoId: string) => Promise<ScmWorktreeStatusResult>;
};

export const useScmWorktrees = (): ScmWorktreesApi => {
  const createWorktree = useCallback((params: ScmCreateWorktreeParams) => runCreateWorktree(params), []);
  const removeWorktree = useCallback((params: ScmRemoveWorktreeParams) => runRemoveWorktree(params), []);
  const worktreeStatus = useCallback((repoId: string) => fetchWorktreeStatus(repoId), []);
  return { createWorktree, removeWorktree, worktreeStatus };
};
