/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ScmRemoveWorktreeParams,
  ScmRemoveWorktreeResult,
  ScmRepository,
} from '@/renderer/pages/conversation/SourceControl/scmModel';
import type { ScmWorktreeOutcome } from '@/renderer/pages/conversation/SourceControl/scmStore';

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
const flatten = (
  obj: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {}
): Record<string, string> => {
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value))
      flatten(value as Record<string, unknown>, full, out);
    else out[full] = String(value);
  }
  return out;
};
const readLocale = (module: string): Record<string, string> =>
  flatten(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en-US', `${module}.json`), 'utf-8')) as Record<string, unknown>
  );
const TABLES: Record<string, Record<string, string>> = {
  conversation: readLocale('conversation'),
  common: readLocale('common'),
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const [moduleName, ...rest] = key.split('.');
      const field = rest.join('.');
      const template =
        (options?.count === 1 ? TABLES[moduleName]?.[`${field}_one`] : undefined) ?? TABLES[moduleName]?.[field] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

import { RemoveWorktreeModal } from '@/renderer/pages/conversation/SourceControl/worktreeUi/RemoveWorktreeModal';

const worktree = (over: Partial<ScmRepository> = {}): ScmRepository => ({
  repo_id: 'scm:pe1/.worktrees/fix-login',
  provider_id: 'git',
  root: { pe_id: 'pe1', relative_path: '.worktrees/fix-login' },
  label: 'fix-login',
  pe_name: 'fix-login',
  head: { name: 'fix-login' },
  is_worktree: true,
  worktree_of: 'scm:pe1',
  capabilities: { staging: true, local_branches: true, history_graph: false, remote_ops: false, worktree: true },
  state: 'idle',
  ...over,
});

type Setup = {
  removeWorktree?: (p: ScmRemoveWorktreeParams) => Promise<ScmWorktreeOutcome<ScmRemoveWorktreeResult>>;
  supportsForce?: boolean;
  worktreeRepo?: ScmRepository;
};

const renderModal = (setup: Setup = {}) => {
  const removeWorktree = vi.fn(
    setup.removeWorktree ?? (async () => ({ kind: 'ok' as const, result: { removed: true, branch_kept: 'fix-login' } }))
  );
  const onRemoved = vi.fn();
  const onCancel = vi.fn();
  const onRefreshList = vi.fn();
  const utils = render(
    <RemoveWorktreeModal
      visible
      worktree={setup.worktreeRepo ?? worktree()}
      primaryName='main-repo'
      path={'D:\\repo\\.worktrees\\fix-login'}
      supportsForce={setup.supportsForce}
      removeWorktree={removeWorktree}
      onRemoved={onRemoved}
      onCancel={onCancel}
      onRefreshList={onRefreshList}
    />
  );
  return { ...utils, removeWorktree, onRemoved, onCancel, onRefreshList };
};

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(async () => undefined) },
    configurable: true,
  });
});

afterEach(() => {
  cleanup();
});

describe('RemoveWorktreeModal', () => {
  it('confirm step shows details, generic warning when status is unknown, branch-kept note, and focuses cancel', async () => {
    renderModal();
    await screen.findByTestId('worktree-remove-modal');

    const text = screen.getByTestId('worktree-remove-modal').textContent;
    expect(text).toContain('fix-login');
    expect(text).toContain('D:\\repo\\.worktrees\\fix-login');
    expect(text).toContain('main-repo');
    expect(screen.getByTestId('worktree-remove-warning').textContent).toContain('will be deleted');
    expect(text).toContain('Branch fix-login will be kept.');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('worktree-remove-cancel')));
  });

  it.each([
    [{ dirty: false }, 'no uncommitted changes'],
    [{ modified: 2, untracked: 0 }, '2 uncommitted changes'],
    [{ modified: 0, untracked: 1 }, '1 untracked file'],
    [{ modified: 2, untracked: 1 }, '2 uncommitted changes and 1 untracked files'],
    [{ modified: 1, untracked: 0 }, '1 uncommitted change.'],
  ])('renders the pre-check warning variant for %j', async (status, expected) => {
    renderModal({ worktreeRepo: worktree({ worktree_status: status }) });
    await screen.findByTestId('worktree-remove-modal');
    const warning = screen.queryByTestId('worktree-remove-warning');
    const text = warning ? warning.textContent : screen.getByTestId('worktree-remove-modal').textContent;
    expect(text).toContain(expected);
  });

  it('confirms removal without force, reports success and calls onRemoved; Done closes', async () => {
    const { removeWorktree, onRemoved, onCancel } = renderModal();
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });

    expect(removeWorktree).toHaveBeenCalledWith({ repository: 'scm:pe1/.worktrees/fix-login' });
    expect('force' in removeWorktree.mock.calls[0][0]).toBe(false);
    expect(onRemoved).toHaveBeenCalledWith(worktree());
    expect(await screen.findByTestId('worktree-remove-done')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('Worktree fix-login removed');
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('Branch fix-login was kept');

    fireEvent.click(screen.getByTestId('worktree-remove-done'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('copies the path from the confirm step', async () => {
    renderModal();
    await screen.findByTestId('worktree-remove-modal');
    fireEvent.click(screen.getByTestId('worktree-remove-copy'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('D:\\repo\\.worktrees\\fix-login');
  });

  it('dirty refusal shows counts + detail, then force requires a second confirmation with focus on Back', async () => {
    const { removeWorktree, onRemoved } = renderModal({
      removeWorktree: async (p) =>
        p.force
          ? { kind: 'ok', result: { removed: true, branch_kept: 'fix-login' } }
          : {
              kind: 'rejected',
              reason: 'worktree_dirty',
              code: -32053,
              retryable: false,
              detail: '2 modified, 1 untracked',
              data: { reason: 'worktree_dirty', modified: 2, untracked: 1 },
            },
    });
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });

    const error = await screen.findByTestId('worktree-remove-error');
    expect(error.textContent).toContain('uncommitted changes');
    expect(error.textContent).toContain('2 uncommitted changes and 1 untracked files');
    expect(error.textContent).toContain('2 modified, 1 untracked');
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('commit or clean up');
    expect(removeWorktree).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('worktree-remove-force'));
    const back = await screen.findByTestId('worktree-remove-force-back');
    expect(screen.getByText('Force remove worktree?')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain(
      'permanently deletes uncommitted changes and untracked files'
    );
    await waitFor(() => expect(document.activeElement).toBe(back));
    expect(removeWorktree).toHaveBeenCalledTimes(1);

    // Back returns to the dirty error state, not the initial confirm step.
    fireEvent.click(back);
    expect(await screen.findByTestId('worktree-remove-error')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-remove-force')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('worktree-remove-force'));
    await screen.findByTestId('worktree-remove-force-back');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-force-confirm'));
    });
    expect(removeWorktree).toHaveBeenCalledTimes(2);
    expect(removeWorktree).toHaveBeenLastCalledWith({
      repository: 'scm:pe1/.worktrees/fix-login',
      force: true,
    });
    expect(onRemoved).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('worktree-remove-done')).toBeInTheDocument();
  });

  it('hides the force entry point when supportsForce is false and keeps the manual hint', async () => {
    renderModal({
      supportsForce: false,
      removeWorktree: async () => ({
        kind: 'rejected',
        reason: 'worktree_dirty',
        code: -32053,
        retryable: false,
      }),
    });
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    expect(await screen.findByTestId('worktree-remove-error')).toBeInTheDocument();
    expect(screen.queryByTestId('worktree-remove-force')).toBeNull();
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('commit or clean up');
    expect(screen.getByTestId('worktree-remove-copy')).toBeInTheDocument();
  });

  it.each([
    ['worktree_in_use', -32053, -32053, 'One or more sessions are using this worktree'],
    ['worktree_is_primary', -32053, -32053, 'primary worktree cannot be removed'],
    ['worktree_unsupported', -32052, -32052, 'does not support worktrees'],
  ])('maps %s to a non-retryable error with close only', async (reason, code, _c, expected) => {
    const { onCancel, onRemoved, removeWorktree } = renderModal({
      removeWorktree: async () => ({ kind: 'rejected', reason, code, retryable: false, detail: 'backend detail' }),
    });
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    const error = await screen.findByTestId('worktree-remove-error');
    expect(error.textContent).toContain(expected);
    expect(error.textContent).toContain('backend detail');
    expect(screen.queryByTestId('worktree-remove-retry')).toBeNull();
    expect(screen.queryByTestId('worktree-remove-force')).toBeNull();
    expect(removeWorktree).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('worktree-remove-close'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it('not-found shows a warning and closing refreshes the list and closes', async () => {
    const { onRefreshList, onCancel } = renderModal({
      removeWorktree: async () => ({ kind: 'rejected', reason: 'worktree_not_found', code: -32002, retryable: false }),
    });
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    expect(await screen.findByTestId('worktree-remove-error')).toHaveTextContent('no longer exists');
    expect(screen.queryByTestId('worktree-remove-retry')).toBeNull();
    fireEvent.click(screen.getByTestId('worktree-remove-close'));
    expect(onRefreshList).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('retryable failure offers retry and re-sends the same force value', async () => {
    const removeWorktree = vi
      .fn<(p: ScmRemoveWorktreeParams) => Promise<ScmWorktreeOutcome<ScmRemoveWorktreeResult>>>()
      .mockResolvedValueOnce({
        kind: 'rejected',
        reason: 'worktree_operation_failed',
        code: -32051,
        retryable: true,
        detail: 'io',
      })
      .mockResolvedValueOnce({ kind: 'ok', result: { removed: true } });
    const onRemoved = vi.fn();
    render(
      <RemoveWorktreeModal
        visible
        worktree={worktree()}
        removeWorktree={removeWorktree}
        onRemoved={onRemoved}
        onCancel={vi.fn()}
      />
    );
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    expect(await screen.findByTestId('worktree-remove-retry')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-remove-error').textContent).toContain('Failed to remove');

    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-retry'));
    });
    expect(removeWorktree).toHaveBeenCalledTimes(2);
    expect(removeWorktree).toHaveBeenNthCalledWith(1, { repository: 'scm:pe1/.worktrees/fix-login' });
    expect(removeWorktree).toHaveBeenNthCalledWith(2, { repository: 'scm:pe1/.worktrees/fix-login' });
    expect(onRemoved).toHaveBeenCalledTimes(1);
  });

  it('not-sent is retryable with errNotSent copy', async () => {
    renderModal({ removeWorktree: async () => ({ kind: 'unknown', reason: 'not-sent' }) });
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    expect(await screen.findByTestId('worktree-remove-error')).toHaveTextContent('request was not sent');
    expect(screen.getByTestId('worktree-remove-retry')).toBeInTheDocument();
  });

  it('no-answer shows a warning with no retry and only refresh-and-close', async () => {
    const { onRefreshList, onCancel } = renderModal({
      removeWorktree: async () => ({ kind: 'unknown', reason: 'no-answer' }),
    });
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    expect(await screen.findByTestId('worktree-remove-error')).toHaveTextContent('may have been removed');
    expect(screen.queryByTestId('worktree-remove-retry')).toBeNull();
    fireEvent.click(screen.getByTestId('worktree-remove-refresh-close'));
    expect(onRefreshList).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('is single-flight while submitting, marks aria-busy and hides the close affordance', async () => {
    let resolve!: (v: ScmWorktreeOutcome<ScmRemoveWorktreeResult>) => void;
    const pending = new Promise<ScmWorktreeOutcome<ScmRemoveWorktreeResult>>((r) => {
      resolve = r;
    });
    const { removeWorktree } = renderModal({ removeWorktree: () => pending });
    await screen.findByTestId('worktree-remove-modal');
    fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    await waitFor(() => expect(screen.getByTestId('worktree-remove-modal').getAttribute('aria-busy')).toBe('true'));
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('Removing worktree');
    expect(document.querySelector('.arco-modal-close-icon')).toBeNull();
    expect(screen.getByTestId('worktree-remove-cancel')).toBeDisabled();
    expect(removeWorktree).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolve({ kind: 'ok', result: { removed: true } });
    });
    expect(await screen.findByTestId('worktree-remove-done')).toBeInTheDocument();
  });
});
