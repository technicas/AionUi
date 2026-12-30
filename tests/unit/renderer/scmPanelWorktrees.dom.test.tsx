/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ScmCreateWorktreeParams,
  ScmCreateWorktreeResult,
  ScmRemoveWorktreeParams,
  ScmRemoveWorktreeResult,
  ScmRepository,
  ScmStatus,
  ScmWorktreeStatusResult,
} from '@/renderer/pages/conversation/SourceControl/scmModel';
import type { ScmPort } from '@/renderer/pages/conversation/SourceControl/scmStore';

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

vi.mock('@/renderer/pages/conversation/SourceControl/scmTransport', () => ({
  initScmRuntime: () => ({}),
}));

const openPreviewMock = vi.fn();
vi.mock('@/renderer/pages/conversation/Preview', () => ({
  usePreviewContext: () => ({ openPreview: openPreviewMock }),
}));

import { ScmPanel } from '@/renderer/pages/conversation/SourceControl/ScmPanel';
import {
  configureScmStore,
  getScmSnapshot,
  resetScmStoreForTest,
} from '@/renderer/pages/conversation/SourceControl/scmStore';
import { resetScmUiStoreForTest } from '@/renderer/pages/conversation/SourceControl/scmUiStore';
import {
  resetCurrentConversationForTest,
  setCurrentConversation,
} from '@/renderer/pages/conversation/explorer/currentConversationStore';

const CAPS = { staging: true, local_branches: true, history_graph: false, remote_ops: false };

const repo = (over: Partial<ScmRepository> = {}): ScmRepository => ({
  repo_id: 'scm:pe1',
  provider_id: 'git',
  root: { pe_id: 'pe1', relative_path: '' },
  label: 'main-repo',
  pe_name: 'main-repo',
  head: { name: 'main' },
  capabilities: { ...CAPS, worktree: true },
  state: 'idle',
  ...over,
});

const worktreeRepo = (name: string, over: Partial<ScmRepository> = {}): ScmRepository =>
  repo({
    repo_id: `scm:pe1/.worktrees/${name}`,
    root: { pe_id: 'pe1', relative_path: `.worktrees/${name}` },
    label: name,
    pe_name: name,
    head: { name },
    is_worktree: true,
    worktree_of: 'scm:pe1',
    root_path: `D:\\repo\\.worktrees\\${name}`,
    ...over,
  });

const status = (repoId: string, seq: number): ScmStatus => ({
  repository: { repo_id: repoId },
  resources: [],
  seq,
});

type Setup = {
  repositories?: ScmRepository[];
  createWorktree?: (p: ScmCreateWorktreeParams) => Promise<ScmCreateWorktreeResult>;
  removeWorktree?: (p: ScmRemoveWorktreeParams) => Promise<ScmRemoveWorktreeResult>;
  worktreeStatus?: (repoId: string) => Promise<ScmWorktreeStatusResult>;
};

const installPort = (setup: Setup) => {
  let repos = setup.repositories ?? [];
  const listCalls: string[] = [];
  const createCalls: ScmCreateWorktreeParams[] = [];
  const removeCalls: ScmRemoveWorktreeParams[] = [];
  const unsubscribeCalls: string[][] = [];
  const statusCalls: string[] = [];
  const port: ScmPort = {
    listRepositories: async (projectId) => {
      listCalls.push(projectId);
      return { repositories: repos };
    },
    subscribe: async (ids) => ({ statuses: ids.map((id) => status(id, 1)) }),
    unsubscribe: (ids) => {
      unsubscribeCalls.push(ids);
    },
    status: async (id) => status(id, 1),
    diff: async () => ({}),
    act: async () => ({}),
    createWorktree: async (p) => {
      createCalls.push(p);
      if (setup.createWorktree) return setup.createWorktree(p);
      const created = worktreeRepo(p.name, {
        worktree_status: { dirty: false },
      });
      repos = [...repos, created];
      return {
        worktree: created,
        name: p.name,
        branch: p.name,
        from_ref: p.from_ref ?? 'main',
        path: `D:/repo/.worktrees/${p.name}`,
        relative_path: `.worktrees/${p.name}`,
        project_id: 'p1',
      };
    },
    removeWorktree: async (p) => {
      removeCalls.push(p);
      if (setup.removeWorktree) return setup.removeWorktree(p);
      repos = repos.filter((r) => r.repo_id !== p.repository);
      return { removed: true, repository: p.repository, branch_kept: 'x' };
    },
    worktreeStatus: async (repoId) => {
      statusCalls.push(repoId);
      if (setup.worktreeStatus) return setup.worktreeStatus(repoId);
      return { modified: 0, untracked: 0, dirty: false, truncated: false };
    },
  };
  configureScmStore(port);
  return {
    listCalls,
    createCalls,
    removeCalls,
    unsubscribeCalls,
    statusCalls,
    setRepos: (next: ScmRepository[]) => (repos = next),
  };
};

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <pre data-testid='location-probe'>{JSON.stringify({ pathname: location.pathname, state: location.state })}</pre>
  );
};

beforeEach(() => {
  resetScmStoreForTest();
  resetScmUiStoreForTest();
  resetCurrentConversationForTest();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  resetScmStoreForTest();
  resetScmUiStoreForTest();
  resetCurrentConversationForTest();
});

describe('ScmPanel worktree entry points (capability gating)', () => {
  it('hides the new-worktree entry when capabilities.worktree is missing or false (degrade by hiding)', async () => {
    installPort({ repositories: [repo({ capabilities: CAPS })] });
    render(<ScmPanel projectId='p1' />);
    await screen.findByText('No changes');
    expect(document.querySelector('[data-scm-worktree-new]')).toBeNull();
    expect(document.querySelector('[data-scm-worktree-add]')).toBeNull();
    expect(document.querySelector('[data-scm-worktree-remove]')).toBeNull();
  });

  it('shows the new-worktree action on the Changes header for a single worktree-capable repo (no repo list)', async () => {
    installPort({ repositories: [repo()] });
    render(<ScmPanel projectId='p1' />);
    const btn = await waitFor(() => {
      const el = document.querySelector('[data-scm-worktree-new]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(btn.getAttribute('aria-label')).toBe('New worktree session');
    expect(document.querySelector('[data-scm-repo-list]')).toBeNull();

    fireEvent.click(btn);
    expect(await screen.findByTestId('worktree-create-modal')).toBeInTheDocument();
  });

  it('hides the header entry for multi-repo projects and shows add rows only under capable primaries', async () => {
    installPort({
      repositories: [
        repo(),
        repo({
          repo_id: 'scm:pe2',
          root: { pe_id: 'pe2', relative_path: '' },
          label: 'no-wt-provider',
          pe_name: 'no-wt-provider',
          capabilities: CAPS,
        }),
      ],
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    expect(document.querySelector('[data-scm-worktree-new]')).toBeNull();
    expect(document.querySelector('[data-scm-worktree-add="scm:pe1"]')).not.toBeNull();
    expect(document.querySelector('[data-scm-worktree-add="scm:pe2"]')).toBeNull();
  });

  it('shows the add row even when a multi-repo project has no worktrees yet, and clicking it opens the modal', async () => {
    installPort({ repositories: [repo()] });
    render(<ScmPanel projectId='p1' />);
    await screen.findByText('No changes');

    // Single repo: use the header entry; create a worktree → list becomes multi-repo.
    fireEvent.click(document.querySelector('[data-scm-worktree-new]') as HTMLElement);
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-only'));
    });

    await waitFor(() => expect(document.querySelector('[data-scm-repo-list]')).not.toBeNull());
    expect(document.querySelector('[data-scm-worktree-add="scm:pe1"]')).not.toBeNull();
    expect(document.querySelector('[data-scm-worktree-new]')).toBeNull();
  });
});

describe('ScmPanel worktree rows: badges, usage and remove affordance', () => {
  it('renders worktree badge, current/in-use usage badges, disables remove for in-use rows and skips primary rows', async () => {
    setCurrentConversation('conv-current');
    installPort({
      repositories: [
        repo(),
        worktreeRepo('fix-login', { worktree_used_by: ['conv-current'] }),
        worktreeRepo('exp-cache', { worktree_used_by: ['conv-a', 'conv-b'] }),
        worktreeRepo('clean', { worktree_used_by: [] }),
      ],
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(4));

    const rows = [...document.querySelectorAll('[data-scm-repo-item]')];
    const byId = (id: string) => rows.find((r) => r.getAttribute('data-scm-repo-item') === id) as HTMLElement;

    // Primary: no worktree badge, no remove button.
    expect(byId('scm:pe1').querySelector('[data-scm-worktree-badge]')).toBeNull();
    expect(byId('scm:pe1').querySelector('[data-scm-worktree-remove]')).toBeNull();

    // Current session usage.
    const current = byId('scm:pe1/.worktrees/fix-login');
    expect(current.querySelector('[data-scm-worktree-badge]')?.textContent).toBe('Worktree');
    expect(current.querySelector('[data-scm-worktree-usage="current"]')?.textContent).toBe('Current session');
    const currentRemove = current.querySelector('[data-scm-worktree-remove]') as HTMLElement;
    expect(currentRemove.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(currentRemove);
    expect(screen.queryByTestId('worktree-remove-modal')).toBeNull();

    // Other sessions usage.
    const inUse = byId('scm:pe1/.worktrees/exp-cache');
    expect(inUse.querySelector('[data-scm-worktree-usage="in-use"]')?.textContent).toBe('In use');
    const inUseRemove = inUse.querySelector('[data-scm-worktree-remove]') as HTMLElement;
    expect(inUseRemove.getAttribute('aria-disabled')).toBe('true');
    expect(inUseRemove.getAttribute('aria-label')).toContain('2 sessions');

    // Clean row: enabled and opens the remove modal.
    const clean = byId('scm:pe1/.worktrees/clean');
    expect(clean.querySelector('[data-scm-worktree-usage]')).toBeNull();
    const cleanRemove = clean.querySelector('[data-scm-worktree-remove]') as HTMLElement;
    expect(cleanRemove.getAttribute('aria-disabled')).toBeNull();
    fireEvent.click(cleanRemove);
    expect(await screen.findByTestId('worktree-remove-modal')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('D:\\repo\\.worktrees\\clean');
  });

  it('degrades unknown worktree_used_by: no usage badge and remove stays enabled', async () => {
    installPort({ repositories: [repo(), worktreeRepo('legacy')] });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    const row = document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/legacy"]') as HTMLElement;
    expect(row.querySelector('[data-scm-worktree-usage]')).toBeNull();
    const remove = row.querySelector('[data-scm-worktree-remove]') as HTMLElement;
    expect(remove.getAttribute('aria-disabled')).toBeNull();
    expect(row.getAttribute('title')).toBe('D:\\repo\\.worktrees\\legacy');
  });

  it('renders an orphan worktree at the outer level with badge and remove, and hides remove when capability is false', async () => {
    installPort({
      repositories: [
        repo({ repo_id: 'scm:pe2', label: 'other', pe_name: 'other', root: { pe_id: 'pe2', relative_path: '' } }),
        worktreeRepo('stray', {
          worktree_of: 'scm:pe1-missing',
          capabilities: { ...CAPS, worktree: true },
        }),
        worktreeRepo('stray-no-cap', {
          worktree_of: 'scm:pe1-missing',
          capabilities: CAPS,
        }),
      ],
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(3));

    const stray = document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/stray"]') as HTMLElement;
    expect(stray.querySelector('[data-scm-worktree-badge]')).not.toBeNull();
    expect(stray.querySelector('[data-scm-worktree-remove]')).not.toBeNull();
    // Orphan row carries no indent.
    expect(stray.style.paddingInlineStart).toBe('');

    const noCap = document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/stray-no-cap"]') as HTMLElement;
    expect(noCap.querySelector('[data-scm-worktree-remove]')).toBeNull();
  });
});

describe('ScmPanel worktree create/remove flows', () => {
  it('create-and-open refreshes the repo list and navigates to /guid with workspace + worktree metadata', async () => {
    const port = installPort({ repositories: [repo()] });
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path='/' element={<ScmPanel projectId='p1' />} />
          <Route path='/guid' element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    );
    await screen.findByText('No changes');
    const listsBefore = port.listCalls.length;

    fireEvent.click(document.querySelector('[data-scm-worktree-new]') as HTMLElement);
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'fix-login' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-submit'));
    });

    const probe = await screen.findByTestId('location-probe');
    const parsed = JSON.parse(probe.textContent ?? '{}') as {
      pathname: string;
      state: { workspace: string; worktree: Record<string, unknown> };
    };
    expect(parsed.pathname).toBe('/guid');
    expect(parsed.state.workspace).toBe('D:/repo/.worktrees/fix-login');
    expect(parsed.state.worktree).toMatchObject({
      name: 'fix-login',
      branch: 'fix-login',
      repo_name: 'main-repo',
      repository: 'scm:pe1',
      project_id: 'p1',
      from_ref: 'main',
      path: 'D:/repo/.worktrees/fix-login',
    });
    expect(port.createCalls).toEqual([{ repository: 'scm:pe1', name: 'fix-login', from_ref: 'main' }]);
    expect(port.listCalls.length).toBeGreaterThan(listsBefore);
  });

  it('create-only refreshes the list without navigating; the new worktree appears', async () => {
    const port = installPort({ repositories: [repo()] });
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path='/' element={<ScmPanel projectId='p1' />} />
          <Route path='/guid' element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    );
    await screen.findByText('No changes');

    fireEvent.click(document.querySelector('[data-scm-worktree-new]') as HTMLElement);
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'exp-cache' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-only'));
    });

    expect(await screen.findByTestId('worktree-create-done')).toBeInTheDocument();
    expect(screen.queryByTestId('location-probe')).toBeNull();
    expect(port.createCalls).toHaveLength(1);
    await waitFor(() =>
      expect(document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/exp-cache"]')).not.toBeNull()
    );
  });

  it('remove success refreshes the list, collapses back to single-repo and restores the header entry', async () => {
    const port = installPort({ repositories: [repo(), worktreeRepo('fix-login')] });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/fix-login"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });

    expect(port.removeCalls).toEqual([{ repository: 'scm:pe1/.worktrees/fix-login' }]);
    expect(await screen.findByTestId('worktree-remove-done')).toBeInTheDocument();
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain('Worktree fix-login removed');

    await waitFor(() => expect(document.querySelector('[data-scm-repo-list]')).toBeNull());
    expect(document.querySelector('[data-scm-worktree-new]')).not.toBeNull();
  });

  it('remove failure keeps the modal open in the error state and does not remove the row', async () => {
    const port = installPort({
      repositories: [repo(), worktreeRepo('fix-login')],
      removeWorktree: async () => {
        throw Object.assign(new Error('in use'), {});
      },
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/fix-login"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });

    expect(await screen.findByTestId('worktree-remove-error')).toBeInTheDocument();
    expect(port.removeCalls).toHaveLength(1);
    expect(document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/fix-login"]')).not.toBeNull();
  });

  it('removes a worktree via the modal in a multi-repo project and refreshes from rediscover', async () => {
    const port = installPort({
      repositories: [
        repo(),
        repo({
          repo_id: 'scm:pe2',
          label: 'shared-lib',
          pe_name: 'shared-lib',
          root: { pe_id: 'pe2', relative_path: '' },
        }),
        worktreeRepo('exp-cache'),
      ],
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(3));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/exp-cache"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-remove-confirm'));
    });
    expect(port.removeCalls).toHaveLength(1);
    await waitFor(() =>
      expect(document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/exp-cache"]')).toBeNull()
    );
    expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2);
  });
});

describe('ScmPanel worktree on-open status refresh (P5-1738)', () => {
  it('asks for a fresh status when the remove dialog opens and shows the dirty warning from it', async () => {
    const port = installPort({
      repositories: [repo(), worktreeRepo('fix-login', { worktree_status: { dirty: false } })],
      worktreeStatus: async () => ({ modified: 2, untracked: 1, dirty: true, truncated: false }),
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/fix-login"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await waitFor(() => expect(port.statusCalls).toEqual(['scm:pe1/.worktrees/fix-login']));
    await waitFor(() =>
      expect(screen.getByTestId('worktree-remove-warning').textContent).toContain(
        '2 uncommitted changes and 1 untracked files'
      )
    );

    const stored = getScmSnapshot().repositories.find((r) => r.repo_id === 'scm:pe1/.worktrees/fix-login');
    expect(stored?.worktree_status).toEqual({ modified: 2, untracked: 1, dirty: true });
  });

  it('a fresh clean status replaces a stale dirty status in the confirm step', async () => {
    const port = installPort({
      repositories: [
        repo(),
        worktreeRepo('fix-login', { worktree_status: { modified: 2, untracked: 0, dirty: true } }),
      ],
      worktreeStatus: async () => ({ modified: 0, untracked: 0, dirty: false, truncated: false }),
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/fix-login"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await waitFor(() => expect(port.statusCalls).toHaveLength(1));
    await waitFor(() => expect(screen.queryByTestId('worktree-remove-warning')).toBeNull());
    expect(screen.getByTestId('worktree-remove-modal').textContent).toContain(
      'There are no uncommitted changes in this worktree.'
    );
  });

  it('keeps the list-provided status when the on-open request fails', async () => {
    const port = installPort({
      repositories: [
        repo(),
        worktreeRepo('fix-login', { worktree_status: { modified: 2, untracked: 0, dirty: false } }),
      ],
      worktreeStatus: async () => {
        throw new Error('status unavailable');
      },
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/fix-login"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await waitFor(() => expect(port.statusCalls).toHaveLength(1));
    expect(screen.getByTestId('worktree-remove-warning').textContent).toContain('2 uncommitted changes');
    expect(
      getScmSnapshot().repositories.find((r) => r.repo_id === 'scm:pe1/.worktrees/fix-login')?.worktree_status
    ).toEqual({ modified: 2, untracked: 0, dirty: false });
  });

  it('a status reply arriving after the dialog closed does not reopen it or throw', async () => {
    let resolveStatus!: (value: ScmWorktreeStatusResult) => void;
    const port = installPort({
      repositories: [repo(), worktreeRepo('fix-login')],
      worktreeStatus: () =>
        new Promise<ScmWorktreeStatusResult>((resolve) => {
          resolveStatus = resolve;
        }),
    });
    render(<ScmPanel projectId='p1' />);
    await waitFor(() => expect(document.querySelectorAll('[data-scm-repo-item]')).toHaveLength(2));

    fireEvent.click(document.querySelector('[data-scm-worktree-remove="scm:pe1/.worktrees/fix-login"]') as HTMLElement);
    await screen.findByTestId('worktree-remove-modal');
    await waitFor(() => expect(port.statusCalls).toHaveLength(1));
    fireEvent.click(screen.getByTestId('worktree-remove-cancel'));
    await waitFor(() => expect(screen.queryByTestId('worktree-remove-modal')).toBeNull());

    await act(async () => {
      resolveStatus({ modified: 1, untracked: 0, dirty: true });
    });
    expect(screen.queryByTestId('worktree-remove-modal')).toBeNull();
  });
});

describe('ScmPanel worktree create re-discovery retry (P5-1738)', () => {
  const created = worktreeRepo('exp-cache', { worktree_status: { dirty: false } });
  const createdResult = (p: ScmCreateWorktreeParams): ScmCreateWorktreeResult => ({
    worktree: created,
    name: p.name,
    branch: p.name,
    from_ref: p.from_ref ?? 'main',
    path: 'D:/repo/.worktrees/exp-cache',
    relative_path: '.worktrees/exp-cache',
    project_id: 'p1',
  });

  it('retries the re-list until the new worktree appears (lagging list)', async () => {
    let port!: ReturnType<typeof installPort>;
    port = installPort({
      repositories: [repo()],
      createWorktree: async (p) => {
        // The backend's list only catches up after the immediate re-discovery.
        setTimeout(() => port.setRepos([repo(), created]), 0);
        return createdResult(p);
      },
    });
    render(<ScmPanel projectId='p1' />);
    await screen.findByText('No changes');

    fireEvent.click(document.querySelector('[data-scm-worktree-new]') as HTMLElement);
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'exp-cache' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-only'));
    });
    expect(await screen.findByTestId('worktree-create-done')).toBeInTheDocument();

    await waitFor(
      () => expect(document.querySelector('[data-scm-repo-item="scm:pe1/.worktrees/exp-cache"]')).not.toBeNull(),
      { timeout: 3000 }
    );
    // open + immediate rediscover + at least one delayed retry.
    expect(port.listCalls.length).toBeGreaterThanOrEqual(3);
  });

  it('cancels the pending retry on unmount (no further list requests leak)', async () => {
    const port = installPort({
      repositories: [repo()],
      createWorktree: async (p) => createdResult(p),
    });
    const { unmount } = render(<ScmPanel projectId='p1' />);
    await screen.findByText('No changes');

    fireEvent.click(document.querySelector('[data-scm-worktree-new]') as HTMLElement);
    await screen.findByTestId('worktree-create-modal');
    fireEvent.change(document.getElementById('worktree-create-name') as HTMLInputElement, {
      target: { value: 'exp-cache' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('worktree-create-only'));
    });
    await screen.findByTestId('worktree-create-done');
    await waitFor(() => expect(port.listCalls.length).toBeGreaterThanOrEqual(2));
    const callsAtUnmount = port.listCalls.length;

    unmount();
    await new Promise((resolve) => setTimeout(resolve, 600));

    expect(port.listCalls.length).toBe(callsAtUnmount);
  });
});
