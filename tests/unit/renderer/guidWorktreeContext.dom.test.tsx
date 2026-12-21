/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
  guid: readLocale('guid'),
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

vi.mock('@/common', () => ({
  ipcBridge: {
    dialog: { showOpen: { invoke: vi.fn().mockResolvedValue([]) } },
  },
}));

vi.mock('@/renderer/components/workspace', () => ({
  addRecentWorkspace: vi.fn(),
  getRecentWorkspaces: () => [],
}));

vi.mock('@/renderer/components/base', () => ({
  AionInlineSearchInput: React.forwardRef(() => <input />),
}));

import type { TConversationWorktreeMeta } from '@/common/config/storage';
import GuidWorktreeContextBanner from '@/renderer/pages/guid/components/GuidWorktreeContextBanner';
import GuidWorkspaceFootnote from '@/renderer/pages/guid/components/GuidWorkspaceFootnote';
import WorktreeConversationChip from '@/renderer/pages/conversation/components/WorktreeConversationChip';

const WORKSPACE = 'D:/repo/.worktrees/fix-login';
const conv = (extra: unknown) => ({ extra });
const fullMeta: TConversationWorktreeMeta = {
  name: 'fix-login',
  branch: 'fix-login',
  repo_name: 'main-repo',
  primary_path: 'D:\\repo',
  path: WORKSPACE,
};

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(async () => undefined) },
    configurable: true,
  });
});

afterEach(() => cleanup());

describe('GuidWorktreeContextBanner', () => {
  it('renders the full context, path and copy button inside a labelled region', () => {
    render(
      <GuidWorktreeContextBanner worktree={fullMeta} workspace={WORKSPACE} onUseRepo={vi.fn()} onDismiss={vi.fn()} />
    );
    const region = screen.getByTestId('guid-worktree-context');
    expect(region.getAttribute('role')).toBe('region');
    expect(region.getAttribute('aria-labelledby')).toBe('guid-worktree-context-title');
    expect(region.textContent).toContain('New session in a worktree');
    expect(region.textContent).toContain('fix-login');
    expect(region.textContent).toContain('main-repo');
    expect(region.textContent).toContain('The current session and its working directory are not changed.');
    expect(region.textContent).toContain(WORKSPACE);

    fireEvent.click(screen.getByTestId('guid-worktree-context-copy'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(WORKSPACE);
  });

  it.each([
    [{ name: 'wt', branch: 'wt' }, 'The new session will run in worktree wt (branch wt).'],
    [{ name: 'wt', repo_name: 'repo' }, 'The new session will run in worktree wt (repository repo).'],
    [{ name: 'wt' }, 'The new session will run in worktree wt.'],
  ])('uses the matching body variant for %j', (meta, expected) => {
    render(<GuidWorktreeContextBanner worktree={meta} workspace={WORKSPACE} onDismiss={vi.fn()} />);
    expect(screen.getByTestId('guid-worktree-context').textContent).toContain(expected);
  });

  it('hides "use original repository" when primary_path is unknown and calls onUseRepo when known', () => {
    const { rerender } = render(
      <GuidWorktreeContextBanner
        worktree={{ name: 'wt', branch: 'wt' }}
        workspace={WORKSPACE}
        onUseRepo={vi.fn()}
        onDismiss={vi.fn()}
      />
    );
    expect(screen.queryByTestId('guid-worktree-context-use-repo')).toBeNull();

    const onUseRepo = vi.fn();
    rerender(
      <GuidWorktreeContextBanner worktree={fullMeta} workspace={WORKSPACE} onUseRepo={onUseRepo} onDismiss={vi.fn()} />
    );
    fireEvent.click(screen.getByTestId('guid-worktree-context-use-repo'));
    expect(onUseRepo).toHaveBeenCalledTimes(1);
  });

  it('dismiss button calls onDismiss with an aria-label', () => {
    const onDismiss = vi.fn();
    render(<GuidWorktreeContextBanner worktree={fullMeta} workspace={WORKSPACE} onDismiss={onDismiss} />);
    const btn = screen.getByTestId('guid-worktree-context-dismiss');
    expect(btn.getAttribute('aria-label')).toBe('Dismiss notice');
    fireEvent.click(btn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('GuidWorkspaceFootnote worktree badge', () => {
  it('shows the worktree badge next to the workspace pill when a badge is supplied', () => {
    const { rerender } = render(
      <GuidWorkspaceFootnote
        workspaceDir={WORKSPACE}
        onSelectWorkspace={vi.fn()}
        onClearWorkspace={vi.fn()}
        worktreeBadge={{ name: 'fix-login', branch: 'fix-login' }}
      />
    );
    expect(screen.getByTestId('guid-workspace-worktree-badge').textContent).toBe('Worktree');

    rerender(<GuidWorkspaceFootnote workspaceDir={WORKSPACE} onSelectWorkspace={vi.fn()} onClearWorkspace={vi.fn()} />);
    expect(screen.queryByTestId('guid-workspace-worktree-badge')).toBeNull();
  });
});

describe('WorktreeConversationChip', () => {
  it('renders nothing when metadata is absent or malformed', () => {
    const { rerender, container } = render(<WorktreeConversationChip conversation={conv({})} />);
    expect(container.firstChild).toBeNull();
    rerender(<WorktreeConversationChip conversation={conv({ worktree: 'fix-login' })} />);
    expect(container.firstChild).toBeNull();
    rerender(<WorktreeConversationChip conversation={conv({ worktree: { name: '  ' } })} />);
    expect(container.firstChild).toBeNull();
    rerender(<WorktreeConversationChip conversation={undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a note chip with the full aria-label when name/branch/repo are present', () => {
    render(<WorktreeConversationChip conversation={conv({ worktree: fullMeta })} />);
    const chip = screen.getByTestId('worktree-conversation-chip');
    expect(chip.getAttribute('role')).toBe('note');
    expect(chip.textContent).toBe('Worktree');
    expect(chip.getAttribute('aria-label')).toBe(
      'This session runs in worktree fix-login (branch fix-login, repository main-repo)'
    );
  });

  it('uses the matching aria-label variant for partial metadata', () => {
    const { rerender } = render(
      <WorktreeConversationChip conversation={conv({ worktree: { name: 'wt', branch: 'wt' } })} />
    );
    expect(screen.getByTestId('worktree-conversation-chip').getAttribute('aria-label')).toBe(
      'This session runs in worktree wt (branch wt)'
    );
    rerender(<WorktreeConversationChip conversation={conv({ worktree: { name: 'wt', repo_name: 'repo' } })} />);
    expect(screen.getByTestId('worktree-conversation-chip').getAttribute('aria-label')).toBe(
      'This session runs in worktree wt (repository repo)'
    );
    rerender(<WorktreeConversationChip conversation={conv({ worktree: { name: 'wt' } })} />);
    expect(screen.getByTestId('worktree-conversation-chip').getAttribute('aria-label')).toBe(
      'This session runs in worktree wt'
    );
  });
});
