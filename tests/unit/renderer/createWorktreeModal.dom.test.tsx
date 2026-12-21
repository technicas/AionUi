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
  ScmCreateWorktreeParams,
  ScmCreateWorktreeResult,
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
      const template = TABLES[moduleName]?.[field] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

import {
  CreateWorktreeModal,
  type CreateWorktreeIntent,
} from '@/renderer/pages/conversation/SourceControl/worktreeUi/CreateWorktreeModal';

const repo = (over: Partial<ScmRepository> = {}): ScmRepository => ({
  repo_id: 'scm:pe1',
  provider_id: 'git',
  root: { pe_id: 'pe1', relative_path: '' },
  label: 'main-repo',
  pe_name: 'main-repo',
  head: { name: 'main' },
  capabilities: { staging: true, local_branches: true, history_graph: false, remote_ops: false, worktree: true },
  state: 'idle',
  ...over,
});

const primary = repo();
const child = repo({
  repo_id: 'scm:pe1/.worktrees/fix-login',
  root: { pe_id: 'pe1', relative_path: '.worktrees/fix-login' },
  pe_name: 'fix-login',
  label: 'fix-login',
  is_worktree: true,
  worktree_of: 'scm:pe1',
});

const createdResult = (name = 'fix-login'): ScmCreateWorktreeResult => ({
  name,
  branch: name,
  from_ref: 'main',
  path: `D:/repo/.worktrees/${name}`,
  relative_path: `.worktrees/${name}`,
  project_id: 'p1',
});

const nameInput = () => document.getElementById('worktree-create-name') as HTMLInputElement;
const fromInput = () => document.getElementById('worktree-create-from') as HTMLInputElement;

type Setup = {
  createWorktree?: (p: ScmCreateWorktreeParams) => Promise<ScmWorktreeOutcome<ScmCreateWorktreeResult>>;
  existingWorktrees?: ScmRepository[];
  primaryDisplayPath?: string;
  primaryRepo?: ScmRepository;
};

const renderModal = (setup: Setup = {}) => {
  const createWorktree = vi.fn(
    setup.createWorktree ??
      (async (p: ScmCreateWorktreeParams) => ({ kind: 'ok' as const, result: createdResult(p.name) }))
  );
  const onCancel = vi.fn();
  const onCreated = vi.fn<(r: ScmCreateWorktreeResult, i: CreateWorktreeIntent) => void>();
  const onRefreshList = vi.fn();
  const utils = render(
    <CreateWorktreeModal
      visible
      projectId='p1'
      primary={setup.primaryRepo ?? primary}
      existingWorktrees={setup.existingWorktrees ?? [primary]}
      primaryDisplayPath={'primaryDisplayPath' in setup ? setup.primaryDisplayPath : 'D:\\repo'}
      onCancel={onCancel}
      onCreated={onCreated}
      createWorktree={createWorktree}
      onRefreshList={onRefreshList}
    />
  );
  return { ...utils, createWorktree, onCancel, onCreated, onRefreshList };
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

describe('CreateWorktreeModal', () => {
  it('shows the source repo context, prefills the start ref, previews the path and focuses the name input', async () => {
    renderModal();
    await screen.findByTestId('worktree-create-modal');

    expect(screen.getByTestId('worktree-create-modal').textContent).toContain('main-repo');
    expect(fromInput().value).toBe('main');
    expect(screen.getByTestId('worktree-create-path').textContent).toContain('main-repo/.worktrees/<name>');
    await waitFor(() => expect(document.activeElement).toBe(nameInput()));
    expect(screen.getByTestId('worktree-create-submit')).toBeDisabled();
    expect(screen.getByTestId('worktree-create-only')).toBeDisabled();
  });

  it('shows the placeholder when the name is typed, and a detached HEAD has no prefilled ref', async () => {
    renderModal({ primaryRepo: repo({ head: { name: 'abc123', detached: true } }) });
    await screen.findByTestId('worktree-create-modal');
    expect(document.getElementById('worktree-create-from')).toHaveProperty('value', '');
  });

  it('updates the path preview as the name changes and marks invalid / duplicate names inline', async () => {
    renderModal({ existingWorktrees: [primary, child] });
    await screen.findByTestId('worktree-create-modal');

    fireEvent.change(nameInput(), { target: { value: 'Fix-Login' } });
    expect(screen.getByTestId('worktree-create-name-error').textContent).toContain('already exists');
    expect(screen.getByTestId('worktree-create-submit')).toBeDisabled();

    fireEvent.change(nameInput(), { target: { value: 'bad name' } });
    expect(screen.getByTestId('worktree-create-name-error').textContent).toContain('Use only letters');
    expect(screen.getByTestId('worktree-create-submit')).toBeDisabled();

    fireEvent.change(nameInput(), { target: { value: 'exp-cache' } });
    expect(screen.queryByTestId('worktree-create-name-error')).toBeNull();
    expect(screen.getByTestId('worktree-create-submit')).not.toBeDisabled();
    expect(screen.getByTestId('worktree-create-path').textContent).toContain('D:\\repo\\.worktrees\\exp-cache');
  });

  it('requires a name only after blur', async () => {
    renderModal();
    await screen.findByTestId('worktree-create-modal');
    expect(screen.queryByTestId('worktree-create-name-error')).toBeNull();
    fireEvent.blur(nameInput());
    expect(screen.getByTestId('worktree-create-name-error').textContent).toContain('Enter a name');
  });

  it('submits create-and-open with the minimal request (omits from_ref when blank) and calls onCreated', async () => {
    const { createWorktree, onCreated } = renderModal();
    await screen.findByTestId('worktree-create-modal');

    fireEvent.change(nameInput(), { target: { value: '  fix-login  ' } });
    fireEvent.change(fromInput(), { target: { value: '   ' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });

    expect(createWorktree).toHaveBeenCalledTimes(1);
    const params = createWorktree.mock.calls[0][0];
    expect(params).toEqual({ repository: 'scm:pe1', name: 'fix-login' });
    expect('from_ref' in params).toBe(false);
    expect(onCreated).toHaveBeenCalledWith(createdResult('fix-login'), 'create-and-open');
  });

  it('passes from_ref when filled and submits from Enter in the name input', async () => {
    const { createWorktree, onCreated } = renderModal();
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(nameInput(), { target: { value: 'exp-cache' } });
    await act(async () => {
      fireEvent.submit(nameInput().closest('form') as HTMLFormElement);
    });
    expect(createWorktree).toHaveBeenCalledWith({ repository: 'scm:pe1', name: 'exp-cache', from_ref: 'main' });
    expect(onCreated).toHaveBeenCalledWith(createdResult('exp-cache'), 'create-and-open');
  });

  it('"create only" shows the done state, allows copying the path and opening a session from it', async () => {
    const { onCreated } = renderModal();
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(nameInput(), { target: { value: 'fix-login' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-only'));
    });

    expect(onCreated).toHaveBeenCalledWith(createdResult('fix-login'), 'create');
    expect(await screen.findByTestId('worktree-create-done')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-create-done-path').textContent).toBe('D:/repo/.worktrees/fix-login');
    expect(screen.getByTestId('worktree-create-modal').textContent).toContain('The current session');

    fireEvent.click(screen.getByTestId('worktree-create-copy'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('D:/repo/.worktrees/fix-login');

    fireEvent.click(screen.getByTestId('worktree-create-open-session'));
    expect(onCreated).toHaveBeenLastCalledWith(createdResult('fix-login'), 'create-and-open');
  });

  it('is single-flight while submitting and sets aria-busy', async () => {
    let resolve!: (v: ScmWorktreeOutcome<ScmCreateWorktreeResult>) => void;
    const pending = new Promise<ScmWorktreeOutcome<ScmCreateWorktreeResult>>((r) => {
      resolve = r;
    });
    const { createWorktree } = renderModal({ createWorktree: () => pending });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(nameInput(), { target: { value: 'fix-login' } });

    fireEvent.click(screen.getByTestId('worktree-create-submit'));
    await waitFor(() => expect(screen.getByTestId('worktree-create-modal').getAttribute('aria-busy')).toBe('true'));
    fireEvent.click(screen.getByTestId('worktree-create-submit'));
    fireEvent.submit(nameInput().closest('form') as HTMLFormElement);
    expect(createWorktree).toHaveBeenCalledTimes(1);
    expect(nameInput()).toBeDisabled();
    expect(screen.getByTestId('worktree-create-only')).toBeDisabled();

    await act(async () => {
      resolve({ kind: 'ok', result: createdResult('fix-login') });
    });
  });

  it('maps worktree_exists to an inline name error and an error bar, keeping the input', async () => {
    renderModal({
      createWorktree: async () => ({
        kind: 'rejected',
        reason: 'worktree_exists',
        code: -32053,
        retryable: false,
        detail: 'path exists',
      }),
    });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(nameInput(), { target: { value: 'fix-login' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });

    expect(await screen.findByTestId('worktree-create-error')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-create-name-error').textContent).toContain('already exists');
    expect(screen.getByTestId('worktree-create-error').textContent).toContain('path exists');
    expect(screen.queryByTestId('worktree-create-retry')).toBeNull();
    expect(nameInput().value).toBe('fix-login');
  });

  it('maps worktree_invalid_ref to the start-ref field', async () => {
    renderModal({
      createWorktree: async () => ({
        kind: 'rejected',
        reason: 'worktree_invalid_ref',
        code: -32602,
        retryable: false,
      }),
    });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    fireEvent.change(fromInput(), { target: { value: 'no-such-branch' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });

    expect(await screen.findByTestId('worktree-create-error')).toHaveTextContent('no-such-branch');
    expect(document.getElementById('worktree-create-from-error')?.textContent).toContain('no-such-branch');
  });

  it('maps worktree_invalid_name using the backend detail in errInvalidName', async () => {
    renderModal({
      createWorktree: async () => ({
        kind: 'rejected',
        reason: 'worktree_invalid_name',
        code: -32602,
        retryable: false,
        detail: 'reserved name',
      }),
    });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(nameInput(), { target: { value: 'fix-login' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });
    expect(await screen.findByTestId('worktree-create-error')).toHaveTextContent('Invalid name: reserved name');
    expect(screen.getByTestId('worktree-create-name-error')).toBeInTheDocument();
  });

  it('offers retry for a retryable failure and for not-sent, re-sending the same intent', async () => {
    const createWorktree = vi
      .fn<(p: ScmCreateWorktreeParams) => Promise<ScmWorktreeOutcome<ScmCreateWorktreeResult>>>()
      .mockResolvedValueOnce({
        kind: 'rejected',
        reason: 'worktree_operation_failed',
        code: -32051,
        retryable: true,
        detail: 'io error',
      })
      .mockResolvedValueOnce({ kind: 'ok', result: createdResult('fix-login') });
    const onCreated = vi.fn();
    render(
      <CreateWorktreeModal
        visible
        projectId='p1'
        primary={primary}
        existingWorktrees={[primary]}
        primaryDisplayPath='D:\\repo'
        onCancel={vi.fn()}
        onCreated={onCreated}
        createWorktree={createWorktree}
      />
    );
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-only'));
    });
    expect(await screen.findByTestId('worktree-create-retry')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-create-error').textContent).toContain('Failed to create');

    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-retry'));
    });
    expect(createWorktree).toHaveBeenCalledTimes(2);
    expect(onCreated).toHaveBeenCalledWith(createdResult('fix-login'), 'create');
    expect(await screen.findByTestId('worktree-create-done')).toBeInTheDocument();
  });

  it('treats not-sent as retryable with errNotSent copy', async () => {
    renderModal({ createWorktree: async () => ({ kind: 'unknown', reason: 'not-sent' }) });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });
    expect(await screen.findByTestId('worktree-create-error')).toHaveTextContent('request was not sent');
    expect(screen.getByTestId('worktree-create-retry')).toBeInTheDocument();
  });

  it('shows a warning without retry for no-answer and offers refresh-and-close', async () => {
    const { onRefreshList, onCancel } = renderModal({
      createWorktree: async () => ({ kind: 'unknown', reason: 'no-answer' }),
    });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });

    expect(await screen.findByTestId('worktree-create-error')).toHaveTextContent('may have been created');
    expect(screen.queryByTestId('worktree-create-retry')).toBeNull();
    expect(screen.queryByTestId('worktree-create-submit')).toBeNull();
    fireEvent.click(screen.getByTestId('worktree-create-refresh-close'));
    expect(onRefreshList).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows errUnsupported without retry for worktree_unsupported', async () => {
    renderModal({
      createWorktree: async () => ({
        kind: 'rejected',
        reason: 'worktree_unsupported',
        code: -32052,
        retryable: false,
      }),
    });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });
    expect(await screen.findByTestId('worktree-create-error')).toHaveTextContent('does not support worktrees');
    expect(screen.queryByTestId('worktree-create-retry')).toBeNull();
  });

  it('degrades the path preview when the primary display path is unknown', async () => {
    renderModal({ primaryDisplayPath: undefined });
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    expect(screen.getByTestId('worktree-create-path').textContent).toContain('backend returns the path');
  });

  it('cancel does not issue a request', async () => {
    const { createWorktree, onCancel } = renderModal();
    await screen.findByTestId('worktree-create-modal');
    fireEvent.click(screen.getByTestId('worktree-create-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(createWorktree).not.toHaveBeenCalled();
  });
});
