/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import type { ProjectDetailDto } from '@/common/types/project';
import type { ScmRepository } from '@/renderer/pages/conversation/SourceControl/scmModel';
import {
  canManageWorktrees,
  classifyWorktreeError,
  classifyWorktreeUsage,
  createWorktreeErrorKey,
  dirtyCountsFromData,
  dirtyVariantOf,
  existingWorktreeNames,
  joinDisplayPath,
  previewWorktreePath,
  removeWorktreeErrorKey,
  resolvePrimaryRootPath,
  resolveRepositoryPath,
  validateWorktreeName,
  worktreeDisplayName,
} from '@/renderer/pages/conversation/SourceControl/worktreeUi/worktreeModel';

const readKey = (obj: unknown, key: string): unknown => {
  let cursor = obj;
  for (const part of key.split('.')) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
};

const repo = (over: Partial<ScmRepository> = {}): ScmRepository => ({
  repo_id: 'scm:pe1',
  provider_id: 'git',
  root: { pe_id: 'pe1', relative_path: '' },
  label: 'aion',
  capabilities: { staging: true, local_branches: true, history_graph: false, remote_ops: false },
  state: 'idle',
  ...over,
});

const detail: ProjectDetailDto = {
  project_id: 'p1',
  name: 'proj',
  explorer: {
    workspace_pe_id: 'pe1',
    entries: [
      {
        pe_id: 'pe1',
        role: 'workspace',
        display_path: 'D:\\work\\main-repo',
        order_index: 0,
        runtime_status: 'available',
      },
    ],
  },
};

describe('validateWorktreeName', () => {
  it.each(['a1', 'fix-login', 'v1.2_x-3', 'A'])('accepts valid name %s', (name) => {
    expect(validateWorktreeName(name)).toEqual({ ok: true });
  });

  it.each(['', '   ', '.hidden', '-x', 'x.', 'a..b', 'a/b', 'a b', 'x.lock', 'CON', 'com1', 'a~b', 'x'.repeat(65)])(
    'rejects invalid name %j',
    (name) => {
      const result = validateWorktreeName(name);
      expect(result.ok).toBe(false);
    }
  );

  it('distinguishes required / too long / invalid', () => {
    expect(validateWorktreeName('')).toEqual({
      ok: false,
      key: 'conversation.explorer.scm.worktrees.create.nameRequired',
    });
    expect(validateWorktreeName('x'.repeat(65))).toEqual({
      ok: false,
      key: 'conversation.explorer.scm.worktrees.create.nameTooLong',
    });
    expect(validateWorktreeName('bad name')).toEqual({
      ok: false,
      key: 'conversation.explorer.scm.worktrees.create.nameInvalid',
    });
  });

  it('rejects duplicate existing names case-insensitively', () => {
    expect(validateWorktreeName('Fix-Login', ['fix-login'])).toEqual({
      ok: false,
      key: 'conversation.explorer.scm.worktrees.create.nameExists',
    });
    expect(validateWorktreeName('other', ['fix-login'])).toEqual({ ok: true });
  });
});

describe('display/path helpers', () => {
  it('prefers pe_name then label then root_path basename then repo_id', () => {
    expect(worktreeDisplayName(repo({ pe_name: 'Shown', label: 'aion' }))).toBe('Shown');
    expect(worktreeDisplayName(repo({ pe_name: '', label: 'aion' }))).toBe('aion');
    expect(worktreeDisplayName(repo({ label: '', root_path: 'C:\\r\\.worktrees\\fix-login' }))).toBe('fix-login');
    expect(worktreeDisplayName(repo({ label: '', pe_name: '' }))).toBe('scm:pe1');
  });

  it('previews the worktree path with the base separator and normalizes the name', () => {
    expect(previewWorktreePath('D:\\work\\main-repo', 'fix-login')).toBe('D:\\work\\main-repo\\.worktrees\\fix-login');
    expect(previewWorktreePath('/home/me/repo/', ' fix-login ')).toBe('/home/me/repo/.worktrees/fix-login');
    expect(previewWorktreePath(undefined, 'fix-login')).toBeUndefined();
    expect(previewWorktreePath('D:\\work\\main-repo', '  ')).toBeUndefined();
  });

  it('joins display path with a pe-relative path', () => {
    expect(joinDisplayPath('/repo', '')).toBe('/repo');
    expect(joinDisplayPath('/repo', 'sub/dir')).toBe('/repo/sub/dir');
    expect(joinDisplayPath('D:\\repo', '.worktrees/wt')).toBe('D:\\repo\\.worktrees\\wt');
  });

  it('resolves paths preferring root_path, else projectDetail entries', () => {
    expect(resolveRepositoryPath(repo({ root_path: 'C:\\explicit' }), detail)).toBe('C:\\explicit');
    expect(resolveRepositoryPath(repo(), detail)).toBe('D:\\work\\main-repo');
    expect(resolveRepositoryPath(repo({ root: { pe_id: 'pe1', relative_path: 'wt' } }), detail)).toBe(
      'D:\\work\\main-repo\\wt'
    );
    expect(resolveRepositoryPath(repo({ root: { pe_id: 'unknown', relative_path: '' } }), detail)).toBeUndefined();
    expect(resolvePrimaryRootPath(repo(), detail)).toBe('D:\\work\\main-repo');
  });

  it('existingWorktreeNames lists children of the given primary', () => {
    const repos = [
      repo({ repo_id: 'p' }),
      repo({ repo_id: 'w1', pe_name: 'fix-login', worktree_of: 'p' }),
      repo({ repo_id: 'w2', label: 'exp', worktree_of: 'p' }),
      repo({ repo_id: 'w3', label: 'other', worktree_of: 'q' }),
    ];
    expect(existingWorktreeNames(repos, 'p')).toEqual(['fix-login', 'exp']);
  });
});

describe('worktree capability and usage', () => {
  it('requires an explicit capabilities.worktree === true', () => {
    expect(canManageWorktrees(undefined)).toBe(false);
    expect(canManageWorktrees({ staging: true, local_branches: true, history_graph: false, remote_ops: false })).toBe(
      false
    );
    expect(canManageWorktrees({ ...repo().capabilities, worktree: false })).toBe(false);
    expect(canManageWorktrees({ ...repo().capabilities, worktree: true })).toBe(true);
  });

  it('classifies current / in-use / none and degrades when worktree_used_by is absent', () => {
    expect(classifyWorktreeUsage(repo(), 'c1')).toEqual({ usage: 'none', count: 0 });
    expect(classifyWorktreeUsage(repo({ worktree_used_by: [] }), 'c1')).toEqual({ usage: 'none', count: 0 });
    expect(classifyWorktreeUsage(repo({ worktree_used_by: ['c1'] }), 'c1')).toEqual({ usage: 'current', count: 1 });
    expect(classifyWorktreeUsage(repo({ worktree_used_by: ['c2', 'c3'] }), 'c1')).toEqual({
      usage: 'in-use',
      count: 2,
    });
    expect(classifyWorktreeUsage(repo({ worktree_used_by: ['c2'] }), null)).toEqual({ usage: 'in-use', count: 1 });
  });
});

describe('error mapping', () => {
  it.each([
    ['worktree_invalid_name', undefined, 'invalid-name', false],
    ['worktree_exists', undefined, 'exists', false],
    ['worktree_branch_exists', undefined, 'exists', false],
    ['worktree_invalid_ref', undefined, 'invalid-ref', false],
    ['worktree_unsupported', undefined, 'unsupported', false],
    ['worktree_dirty', undefined, 'dirty', false],
    ['worktree_in_use', undefined, 'in-use', false],
    ['worktree_is_primary', undefined, 'primary', false],
    ['worktree_not_found', undefined, 'not-found', false],
    ['worktree_locked', undefined, 'failed', false],
    ['worktree_operation_failed', undefined, 'retryable', true],
  ] as const)('maps reason %s to kind %s', (reason, _ignored, kind, retryable) => {
    expect(classifyWorktreeError(reason, undefined)).toEqual({ kind, retryable });
  });

  it('falls back to codes when reason is missing', () => {
    expect(classifyWorktreeError(undefined, -32051)).toEqual({ kind: 'retryable', retryable: true });
    expect(classifyWorktreeError(undefined, -32052)).toEqual({ kind: 'unsupported', retryable: false });
    expect(classifyWorktreeError('unknown_reason', -32051)).toEqual({ kind: 'retryable', retryable: true });
    expect(classifyWorktreeError(undefined, undefined)).toEqual({ kind: 'failed', retryable: false });
  });

  it('maps create / remove errors to their i18n keys', () => {
    expect(createWorktreeErrorKey('worktree_invalid_name', -32602)).toBe(
      'conversation.explorer.scm.worktrees.create.errInvalidName'
    );
    expect(createWorktreeErrorKey('worktree_exists', -32053)).toBe(
      'conversation.explorer.scm.worktrees.create.errExists'
    );
    expect(createWorktreeErrorKey('worktree_branch_exists', -32053)).toBe(
      'conversation.explorer.scm.worktrees.create.errExists'
    );
    expect(createWorktreeErrorKey('worktree_invalid_ref', -32602)).toBe(
      'conversation.explorer.scm.worktrees.create.errInvalidRef'
    );
    expect(createWorktreeErrorKey('worktree_unsupported', -32052)).toBe(
      'conversation.explorer.scm.worktrees.create.errUnsupported'
    );
    expect(createWorktreeErrorKey('worktree_operation_failed', -32051)).toBe(
      'conversation.explorer.scm.worktrees.create.errFailed'
    );
    expect(createWorktreeErrorKey('something_else', undefined)).toBe(
      'conversation.explorer.scm.worktrees.create.errFailed'
    );

    expect(removeWorktreeErrorKey('worktree_dirty', -32053)).toBe(
      'conversation.explorer.scm.worktrees.remove.errDirty'
    );
    expect(removeWorktreeErrorKey('worktree_in_use', -32053)).toBe(
      'conversation.explorer.scm.worktrees.remove.errInUse'
    );
    expect(removeWorktreeErrorKey('worktree_is_primary', -32053)).toBe(
      'conversation.explorer.scm.worktrees.remove.errPrimary'
    );
    expect(removeWorktreeErrorKey('worktree_not_found', -32002)).toBe(
      'conversation.explorer.scm.worktrees.remove.errNotFound'
    );
    expect(removeWorktreeErrorKey('worktree_unsupported', -32052)).toBe(
      'conversation.explorer.scm.worktrees.remove.errUnsupported'
    );
    expect(removeWorktreeErrorKey('worktree_operation_failed', -32051)).toBe(
      'conversation.explorer.scm.worktrees.remove.errFailed'
    );
  });

  it('derives dirty variants and counts from status/data', () => {
    expect(dirtyVariantOf(undefined)).toBe('unknown');
    expect(dirtyVariantOf({ dirty: false })).toBe('clean');
    expect(dirtyVariantOf({ modified: 0, untracked: 0 })).toBe('clean');
    expect(dirtyVariantOf({ modified: 2, untracked: 0 })).toBe('modified');
    expect(dirtyVariantOf({ modified: 0, untracked: 1 })).toBe('untracked');
    expect(dirtyVariantOf({ modified: 2, untracked: 1 })).toBe('both');
    expect(dirtyVariantOf({ dirty: true })).toBe('unknown');
    expect(dirtyCountsFromData({ modified: 2, untracked: 1 })).toEqual({ modified: 2, untracked: 1 });
    expect(dirtyCountsFromData({ modified: 2 })).toEqual({ modified: 2, untracked: undefined });
    expect(dirtyCountsFromData(null)).toBeUndefined();
    expect(dirtyCountsFromData({})).toBeUndefined();
  });
});

describe('13 locale key completeness for the worktree UI', () => {
  const LOCALES = [
    'zh-CN',
    'en-US',
    'ja-JP',
    'zh-TW',
    'ko-KR',
    'tr-TR',
    'ru-RU',
    'uk-UA',
    'pt-BR',
    'de-DE',
    'es-ES',
    'fr-FR',
    'fa-IR',
  ];
  const ROOT = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');

  const CONVERSATION_KEYS = [
    'explorer.scm.worktrees.badge',
    'explorer.scm.worktrees.currentBadge',
    'explorer.scm.worktrees.inUseBadge',
    'explorer.scm.worktrees.currentTooltip',
    'explorer.scm.worktrees.inUseTooltip',
    'explorer.scm.worktrees.inUseTooltip_one',
    'explorer.scm.worktrees.inUseTooltip_other',
    'explorer.scm.worktrees.addRow',
    'explorer.scm.worktrees.addRowAria',
    'explorer.scm.worktrees.headerAction',
    'explorer.scm.worktrees.removeTooltip',
    'explorer.scm.worktrees.removeAria',
    'explorer.scm.worktrees.removeDisabledCurrent',
    'explorer.scm.worktrees.removeDisabledInUse',
    'explorer.scm.worktrees.removeDisabledInUse_one',
    'explorer.scm.worktrees.removeDisabledInUse_other',
    'explorer.scm.worktrees.selectAria',
    'explorer.scm.worktrees.create.title',
    'explorer.scm.worktrees.create.doneTitle',
    'explorer.scm.worktrees.create.repoLabel',
    'explorer.scm.worktrees.create.branchLabel',
    'explorer.scm.worktrees.create.repoContextDetached',
    'explorer.scm.worktrees.create.nameLabel',
    'explorer.scm.worktrees.create.namePlaceholder',
    'explorer.scm.worktrees.create.nameHelp',
    'explorer.scm.worktrees.create.nameRequired',
    'explorer.scm.worktrees.create.nameInvalid',
    'explorer.scm.worktrees.create.nameTooLong',
    'explorer.scm.worktrees.create.nameExists',
    'explorer.scm.worktrees.create.fromLabel',
    'explorer.scm.worktrees.create.fromPlaceholder',
    'explorer.scm.worktrees.create.fromHelp',
    'explorer.scm.worktrees.create.fromCurrentHelp',
    'explorer.scm.worktrees.create.pathLabel',
    'explorer.scm.worktrees.create.pathPlaceholder',
    'explorer.scm.worktrees.create.pathUnavailable',
    'explorer.scm.worktrees.create.pathNote',
    'explorer.scm.worktrees.create.currentSessionUntouched',
    'explorer.scm.worktrees.create.submitting',
    'explorer.scm.worktrees.create.errInvalidName',
    'explorer.scm.worktrees.create.errExists',
    'explorer.scm.worktrees.create.errInvalidRef',
    'explorer.scm.worktrees.create.errUnsupported',
    'explorer.scm.worktrees.create.errFailed',
    'explorer.scm.worktrees.create.errNotSent',
    'explorer.scm.worktrees.create.errUnknown',
    'explorer.scm.worktrees.create.refreshAndClose',
    'explorer.scm.worktrees.create.only',
    'explorer.scm.worktrees.create.andSession',
    'explorer.scm.worktrees.create.successBody',
    'explorer.scm.worktrees.create.detailName',
    'explorer.scm.worktrees.create.detailBranch',
    'explorer.scm.worktrees.create.detailPath',
    'explorer.scm.worktrees.create.copyPath',
    'explorer.scm.worktrees.create.done',
    'explorer.scm.worktrees.create.openSession',
    'explorer.scm.worktrees.remove.title',
    'explorer.scm.worktrees.remove.forceTitle',
    'explorer.scm.worktrees.remove.doneTitle',
    'explorer.scm.worktrees.remove.intro',
    'explorer.scm.worktrees.remove.pathLabel',
    'explorer.scm.worktrees.remove.branchLabel',
    'explorer.scm.worktrees.remove.repoLabel',
    'explorer.scm.worktrees.remove.copyPath',
    'explorer.scm.worktrees.remove.warningGeneric',
    'explorer.scm.worktrees.remove.warningDirtyBoth',
    'explorer.scm.worktrees.remove.warningDirtyModified',
    'explorer.scm.worktrees.remove.warningDirtyModified_one',
    'explorer.scm.worktrees.remove.warningDirtyModified_other',
    'explorer.scm.worktrees.remove.warningDirtyUntracked',
    'explorer.scm.worktrees.remove.warningDirtyUntracked_one',
    'explorer.scm.worktrees.remove.warningDirtyUntracked_other',
    'explorer.scm.worktrees.remove.cleanHint',
    'explorer.scm.worktrees.remove.branchKept',
    'explorer.scm.worktrees.remove.confirm',
    'explorer.scm.worktrees.remove.submitting',
    'explorer.scm.worktrees.remove.errDirty',
    'explorer.scm.worktrees.remove.forceHint',
    'explorer.scm.worktrees.remove.force',
    'explorer.scm.worktrees.remove.forceWarning',
    'explorer.scm.worktrees.remove.forceIntro',
    'explorer.scm.worktrees.remove.forceBack',
    'explorer.scm.worktrees.remove.forceConfirm',
    'explorer.scm.worktrees.remove.errInUse',
    'explorer.scm.worktrees.remove.errPrimary',
    'explorer.scm.worktrees.remove.errNotFound',
    'explorer.scm.worktrees.remove.errUnsupported',
    'explorer.scm.worktrees.remove.errFailed',
    'explorer.scm.worktrees.remove.errNotSent',
    'explorer.scm.worktrees.remove.errUnknown',
    'explorer.scm.worktrees.remove.refreshAndClose',
    'explorer.scm.worktrees.remove.doneBody',
    'explorer.scm.worktrees.remove.doneBodyNoBranch',
    'explorer.scm.worktrees.remove.done',
    'worktreeChip.label',
    'worktreeChip.ariaLabel',
    'worktreeChip.ariaLabelNoRepo',
    'worktreeChip.ariaLabelNoBranch',
    'worktreeChip.ariaLabelMinimal',
  ];

  const GUID_KEYS = [
    'worktreeContext.title',
    'worktreeContext.body',
    'worktreeContext.bodyNoRepo',
    'worktreeContext.bodyNoBranch',
    'worktreeContext.bodyMinimal',
    'worktreeContext.currentSessionUntouched',
    'worktreeContext.useRepo',
    'worktreeContext.dismiss',
    'worktreeContext.copyPath',
    'worktreeContext.workspaceBadge',
    'worktreeContext.workspaceBadgeTooltip',
  ];

  it.each(LOCALES)('%s has every new conversation + guid key as a non-empty string', (locale) => {
    const conv = JSON.parse(fs.readFileSync(path.join(ROOT, locale, 'conversation.json'), 'utf-8'));
    const guid = JSON.parse(fs.readFileSync(path.join(ROOT, locale, 'guid.json'), 'utf-8'));
    for (const key of CONVERSATION_KEYS) {
      const value = readKey(conv, key);
      expect(typeof value === 'string' && value.trim().length > 0, `${locale} conversation.${key}`).toBe(true);
    }
    for (const key of GUID_KEYS) {
      const value = readKey(guid, key);
      expect(typeof value === 'string' && value.trim().length > 0, `${locale} guid.${key}`).toBe(true);
    }
  });

  it('keeps placeholder variables in every locale for interpolated keys', () => {
    const interpolated = {
      conversation: {
        'explorer.scm.worktrees.addRowAria': ['repo'],
        'explorer.scm.worktrees.inUseTooltip_other': ['count'],
        'explorer.scm.worktrees.create.errInvalidName': ['detail'],
        'explorer.scm.worktrees.create.errInvalidRef': ['ref'],
        'explorer.scm.worktrees.create.successBody': ['repo', 'name', 'branch'],
        'explorer.scm.worktrees.remove.warningDirtyBoth': ['modified', 'untracked'],
        'explorer.scm.worktrees.remove.doneBody': ['name', 'branch'],
        'worktreeChip.ariaLabel': ['name', 'branch', 'repo'],
      },
      guid: {
        'worktreeContext.body': ['name', 'branch', 'repo'],
        'worktreeContext.workspaceBadgeTooltip': ['name', 'branch'],
      },
    };
    for (const locale of LOCALES) {
      const conv = JSON.parse(fs.readFileSync(path.join(ROOT, locale, 'conversation.json'), 'utf-8'));
      const guid = JSON.parse(fs.readFileSync(path.join(ROOT, locale, 'guid.json'), 'utf-8'));
      for (const [key, vars] of Object.entries(interpolated.conversation)) {
        const text = String(readKey(conv, key));
        for (const v of vars) expect(text, `${locale} conversation.${key} needs {{${v}}}`).toContain(`{{${v}}}`);
      }
      for (const [key, vars] of Object.entries(interpolated.guid)) {
        const text = String(readKey(guid, key));
        for (const v of vars) expect(text, `${locale} guid.${key} needs {{${v}}}`).toContain(`{{${v}}}`);
      }
    }
  });
});
