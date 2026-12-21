/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ScmCreateWorktreeParams,
  ScmRemoveWorktreeParams,
} from '@/renderer/pages/conversation/SourceControl/scmModel';
import {
  configureScmStore,
  fetchWorktreeStatus,
  resetScmStoreForTest,
  runCreateWorktree,
  runRemoveWorktree,
  type ScmPort,
} from '@/renderer/pages/conversation/SourceControl/scmStore';
import { WORKTREE_METHOD } from '@/renderer/pages/conversation/SourceControl/scmTransport';
import { RPC_DISCONNECTED, RPC_RECONNECTED, RpcError } from '@/renderer/pages/conversation/explorer/monitorClient';

const basePort = (): ScmPort => ({
  listRepositories: async () => ({ repositories: [] }),
  subscribe: async () => ({ statuses: [] }),
  unsubscribe: () => {},
  status: async (id) => ({ repository: { repo_id: id }, resources: [], seq: 1 }),
  diff: async () => ({}),
  act: async () => ({}),
});

beforeEach(() => {
  resetScmStoreForTest();
});

describe('worktree wire method names (P5-1084 contract)', () => {
  it('maps to the agreed SCM envelope methods', () => {
    expect(WORKTREE_METHOD).toEqual({
      create: 'scm/createWorktree',
      remove: 'scm/removeWorktree',
      status: 'scm/worktreeStatus',
    });
  });
});

describe('runCreateWorktree / runRemoveWorktree', () => {
  it('returns ok with the backend result and forwards the exact params', async () => {
    const createWorktree = vi.fn(async (p: ScmCreateWorktreeParams) => ({
      worktree: undefined,
      name: p.name,
      branch: p.name,
      path: `D:/repo/.worktrees/${p.name}`,
    }));
    configureScmStore({ ...basePort(), createWorktree });

    const outcome = await runCreateWorktree({ repository: 'scm:pe1', name: 'fix-login', from_ref: 'main' });
    expect(outcome).toEqual({
      kind: 'ok',
      result: { worktree: undefined, name: 'fix-login', branch: 'fix-login', path: 'D:/repo/.worktrees/fix-login' },
    });
    expect(createWorktree).toHaveBeenCalledWith({ repository: 'scm:pe1', name: 'fix-login', from_ref: 'main' });
  });

  it('omits from_ref when the caller leaves it undefined (request shape stays minimal)', async () => {
    const createWorktree = vi.fn(async () => ({ name: 'wt', path: 'D:/repo/.worktrees/wt' }));
    configureScmStore({ ...basePort(), createWorktree });

    await runCreateWorktree({ repository: 'scm:pe1', name: 'wt' });
    expect(createWorktree).toHaveBeenCalledWith({ repository: 'scm:pe1', name: 'wt' });
    expect('from_ref' in (createWorktree.mock.calls[0][0] as object)).toBe(false);
  });

  it('passes force only when set on remove', async () => {
    const removeWorktree = vi.fn(async (p: ScmRemoveWorktreeParams) => ({
      removed: true,
      repository: p.repository,
      branch_kept: 'wt',
    }));
    configureScmStore({ ...basePort(), removeWorktree });

    const plain = await runRemoveWorktree({ repository: 'scm:pe1/.worktrees/wt' });
    expect(plain).toEqual({
      kind: 'ok',
      result: { removed: true, repository: 'scm:pe1/.worktrees/wt', branch_kept: 'wt' },
    });
    expect(removeWorktree).toHaveBeenLastCalledWith({ repository: 'scm:pe1/.worktrees/wt' });

    await runRemoveWorktree({ repository: 'scm:pe1/.worktrees/wt', force: true });
    expect(removeWorktree).toHaveBeenLastCalledWith({ repository: 'scm:pe1/.worktrees/wt', force: true });
  });

  it('classifies a protocol error with data.reason, code, message and retryable flag', async () => {
    configureScmStore({
      ...basePort(),
      createWorktree: async () => {
        throw new RpcError({
          code: -32053,
          message: 'target exists',
          data: { reason: 'worktree_exists', name: 'fix-login', path: 'D:/repo/.worktrees/fix-login' },
        });
      },
    });

    const outcome = await runCreateWorktree({ repository: 'scm:pe1', name: 'fix-login' });
    expect(outcome).toMatchObject({
      kind: 'rejected',
      reason: 'worktree_exists',
      code: -32053,
      retryable: false,
      detail: 'target exists',
      data: { reason: 'worktree_exists', name: 'fix-login', path: 'D:/repo/.worktrees/fix-login' },
    });
  });

  it('marks operation_failed (-32051) retryable and resource_blocked (-32053) not retryable', async () => {
    configureScmStore({
      ...basePort(),
      removeWorktree: async () => {
        throw new RpcError({ code: -32051, message: 'io', data: { reason: 'worktree_operation_failed' } });
      },
    });
    expect(await runRemoveWorktree({ repository: 'r' })).toMatchObject({
      kind: 'rejected',
      reason: 'worktree_operation_failed',
      retryable: true,
    });

    configureScmStore({
      ...basePort(),
      removeWorktree: async () => {
        throw new RpcError({
          code: -32053,
          message: 'dirty',
          data: { reason: 'worktree_dirty', modified: 2, untracked: 1 },
        });
      },
    });
    expect(await runRemoveWorktree({ repository: 'r' })).toMatchObject({
      kind: 'rejected',
      reason: 'worktree_dirty',
      code: -32053,
      retryable: false,
      data: { reason: 'worktree_dirty', modified: 2, untracked: 1 },
    });
  });

  it('preserves code-only errors (no data.reason) for the fallback mapping', async () => {
    configureScmStore({
      ...basePort(),
      removeWorktree: async () => {
        throw new RpcError({ code: -32051, message: 'boom' });
      },
    });
    const outcome = await runRemoveWorktree({ repository: 'r' });
    expect(outcome).toMatchObject({ kind: 'rejected', code: -32051, retryable: true, detail: 'boom' });
    expect((outcome as { reason?: string }).reason).toBeUndefined();
  });

  it('classifies transport failures as unknown: disconnected = not-sent, other = no-answer', async () => {
    configureScmStore({
      ...basePort(),
      createWorktree: async () => {
        throw new RpcError({ code: RPC_DISCONNECTED, message: 'socket closed', transport: true });
      },
    });
    expect(await runCreateWorktree({ repository: 'r', name: 'wt' })).toEqual({
      kind: 'unknown',
      reason: 'not-sent',
    });

    configureScmStore({
      ...basePort(),
      createWorktree: async () => {
        throw new RpcError({ code: RPC_RECONNECTED, message: 'reset before reply', transport: true });
      },
    });
    expect(await runCreateWorktree({ repository: 'r', name: 'wt' })).toEqual({
      kind: 'unknown',
      reason: 'no-answer',
    });
  });

  it('degrades to worktree_unsupported when the port/wiring lacks the method', async () => {
    configureScmStore(basePort());
    expect(await runCreateWorktree({ repository: 'r', name: 'wt' })).toEqual({
      kind: 'rejected',
      reason: 'worktree_unsupported',
      code: -32052,
      retryable: false,
    });
    expect(await runRemoveWorktree({ repository: 'r' })).toMatchObject({
      kind: 'rejected',
      reason: 'worktree_unsupported',
      retryable: false,
    });
    await expect(fetchWorktreeStatus('r')).rejects.toThrow('worktreeStatus unavailable');
  });

  it('forwards worktreeStatus through the port', async () => {
    const worktreeStatus = vi.fn(async () => ({ modified: 3, untracked: 1, dirty: true, truncated: false }));
    configureScmStore({ ...basePort(), worktreeStatus });
    expect(await fetchWorktreeStatus('scm:pe1/.worktrees/wt')).toEqual({
      modified: 3,
      untracked: 1,
      dirty: true,
      truncated: false,
    });
    expect(worktreeStatus).toHaveBeenCalledWith('scm:pe1/.worktrees/wt');
  });
});
