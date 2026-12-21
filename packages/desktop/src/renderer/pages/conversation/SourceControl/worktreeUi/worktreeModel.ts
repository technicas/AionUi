/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Pure helpers for worktree management UI (REQ-053, P5-1060 design, P5-1084
 * contract). No React, no I/O: name validation, display/path derivation, usage
 * classification, and backend error → i18n key mapping. Every helper degrades
 * when optional wire fields are absent (older backend): unknown usage is
 * `none`, unknown capability hides the entry points, unknown reason falls back
 * to the generic failure key with the raw backend message as detail.
 */

import type { ProjectDetailDto } from '@/common/types/project';
import type { ScmCapabilities, ScmRepository, ScmWorktreeStatus } from '../scmModel';
import {
  SCM_ERR_CAPABILITY_UNSUPPORTED,
  SCM_ERR_OPERATION_FAILED,
  type ScmWorktreeOutcome,
  type ScmUnknownReason,
} from '../scmStore';

export const WORKTREE_NAME_MAX_LENGTH = 64;

/** Client mirror of the backend rule (P5-1084 §7): starts alphanumeric, then [A-Za-z0-9._-]. */
const WORKTREE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const WINDOWS_RESERVED_NAME = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

const CREATE_PREFIX = 'conversation.explorer.scm.worktrees.create.';
const REMOVE_PREFIX = 'conversation.explorer.scm.worktrees.remove.';

export type WorktreeNameValidation = { ok: true } | { ok: false; key: string };

export const normalizeWorktreeName = (raw: string): string => raw.trim();

/**
 * Display name for a repository row or worktree modal: `pe_name` first (same
 * precedence as the existing row, with `||` so an empty string falls back),
 * then `label`, then the basename of `root_path`, then the opaque repo_id.
 */
export const worktreeDisplayName = (repo: ScmRepository): string => {
  if (repo.pe_name) return repo.pe_name;
  if (repo.label) return repo.label;
  if (repo.root_path) {
    const parts = repo.root_path.split(/[\\/]+/).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return repo.repo_id;
};

/**
 * Client-side name check (mirrors the backend rules so the primary button can
 * be disabled early). The backend remains authoritative: `worktree_invalid_name`
 * / `worktree_exists` / `worktree_branch_exists` are still mapped if they slip
 * through.
 */
export const validateWorktreeName = (raw: string, existingNames: string[] = []): WorktreeNameValidation => {
  const name = normalizeWorktreeName(raw);
  if (!name) return { ok: false, key: `${CREATE_PREFIX}nameRequired` };
  if (name.length > WORKTREE_NAME_MAX_LENGTH) return { ok: false, key: `${CREATE_PREFIX}nameTooLong` };
  if (
    !WORKTREE_NAME_PATTERN.test(name) ||
    name.includes('..') ||
    name.endsWith('.') ||
    name.toLowerCase().endsWith('.lock') ||
    WINDOWS_RESERVED_NAME.test(name)
  ) {
    return { ok: false, key: `${CREATE_PREFIX}nameInvalid` };
  }
  const lower = name.toLowerCase();
  if (existingNames.some((existing) => existing.toLowerCase() === lower)) {
    return { ok: false, key: `${CREATE_PREFIX}nameExists` };
  }
  return { ok: true };
};

/** Names of the linked worktrees already under a primary repo (for duplicate pre-check). */
export const existingWorktreeNames = (repositories: ScmRepository[], primaryId: string): string[] =>
  repositories
    .filter((repo) => repo.worktree_of === primaryId)
    .map((repo) => worktreeDisplayName(repo))
    .filter((name) => name.length > 0);

/**
 * Whether worktree management entry points may be shown. Strict: only an
 * explicit `capabilities.worktree === true` enables them, so a backend that
 * does not advertise the capability degrades by hiding the UI.
 */
export const canManageWorktrees = (capabilities: ScmCapabilities | undefined): boolean =>
  capabilities?.worktree === true;

export type WorktreeUsage = 'none' | 'current' | 'in-use';

/**
 * Usage state of a linked worktree relative to the active conversation.
 * Authoritative input is `worktree_used_by` (conversation ids). Missing field
 * → `none` (no badge, removal not pre-disabled; backend still enforces).
 */
export const classifyWorktreeUsage = (
  repo: ScmRepository,
  currentConversationId: string | null
): { usage: WorktreeUsage; count: number } => {
  const usedBy = Array.isArray(repo.worktree_used_by)
    ? repo.worktree_used_by.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : [];
  if (usedBy.length === 0) return { usage: 'none', count: 0 };
  if (currentConversationId && usedBy.includes(currentConversationId)) {
    return { usage: 'current', count: usedBy.length };
  }
  return { usage: 'in-use', count: usedBy.length };
};

const pathSeparatorOf = (path: string): string => (path.includes('\\') || /^[A-Za-z]:/.test(path) ? '\\' : '/');

/**
 * Preview of the directory the backend will create: `<primary>/.worktrees/<name>`
 * (P5-1084 §2.1). Returns undefined when the primary path or name is unknown.
 */
export const previewWorktreePath = (primaryDisplayPath: string | undefined, rawName: string): string | undefined => {
  const base = (primaryDisplayPath ?? '').replace(/[\\/]+$/, '');
  const name = normalizeWorktreeName(rawName);
  if (!base || !name) return undefined;
  const sep = pathSeparatorOf(base);
  return `${base}${sep}.worktrees${sep}${name}`;
};

/** Join a project entry `display_path` with a pe-relative path (`/` separated). */
export const joinDisplayPath = (base: string, relativePath?: string): string => {
  const trimmedBase = base.replace(/[\\/]+$/, '');
  const rel = (relativePath ?? '').split('/').filter(Boolean);
  if (rel.length === 0) return trimmedBase;
  const sep = pathSeparatorOf(trimmedBase);
  return `${trimmedBase}${sep}${rel.join(sep)}`;
};

/**
 * Display/absolute path of a repository for tooltips and modals. Prefers the
 * backend-provided `root_path`; otherwise derives it from the project detail
 * (entry `display_path` matching the repo's `pe_id` + `root.relative_path`).
 * Display only — never used for identity or authorization.
 */
export const resolveRepositoryPath = (repo: ScmRepository, projectDetail?: ProjectDetailDto): string | undefined => {
  if (repo.root_path) return repo.root_path;
  const entry = projectDetail?.explorer.entries.find((item) => item.pe_id === repo.root.pe_id);
  if (!entry) return undefined;
  return joinDisplayPath(entry.display_path, repo.root.relative_path);
};

/** Primary repository's change root directory (ignoring a worktree's own relative path). */
export const resolvePrimaryRootPath = (repo: ScmRepository, projectDetail?: ProjectDetailDto): string | undefined => {
  const entry = projectDetail?.explorer.entries.find((item) => item.pe_id === repo.root.pe_id);
  if (!entry) return undefined;
  return entry.display_path.replace(/[\\/]+$/, '');
};

export type WorktreeErrorKind =
  | 'invalid-name'
  | 'exists'
  | 'invalid-ref'
  | 'unsupported'
  | 'dirty'
  | 'in-use'
  | 'primary'
  | 'not-found'
  | 'not-repository'
  | 'out-of-scope'
  | 'retryable'
  | 'failed';

/** Map the backend's stable `data.reason` (then code) to a UI error kind. */
export const classifyWorktreeError = (
  reason: string | undefined,
  code: number | undefined
): { kind: WorktreeErrorKind; retryable: boolean } => {
  switch (reason) {
    case 'worktree_invalid_name':
      return { kind: 'invalid-name', retryable: false };
    case 'worktree_exists':
    case 'worktree_branch_exists':
      return { kind: 'exists', retryable: false };
    case 'worktree_invalid_ref':
      return { kind: 'invalid-ref', retryable: false };
    case 'worktree_unsupported':
      return { kind: 'unsupported', retryable: false };
    case 'worktree_dirty':
      return { kind: 'dirty', retryable: false };
    case 'worktree_in_use':
      return { kind: 'in-use', retryable: false };
    case 'worktree_is_primary':
    case 'worktree_is_worktree_target':
      return { kind: 'primary', retryable: false };
    case 'worktree_not_found':
      return { kind: 'not-found', retryable: false };
    case 'worktree_not_a_repository':
      return { kind: 'not-repository', retryable: false };
    case 'worktree_out_of_scope':
      return { kind: 'out-of-scope', retryable: false };
    case 'worktree_operation_failed':
      return { kind: 'retryable', retryable: true };
    default:
      break;
  }
  if (code === SCM_ERR_CAPABILITY_UNSUPPORTED) return { kind: 'unsupported', retryable: false };
  if (code === SCM_ERR_OPERATION_FAILED) return { kind: 'retryable', retryable: true };
  return { kind: 'failed', retryable: false };
};

/** Full i18n key for a create-worktree rejection. */
export const createWorktreeErrorKey = (reason: string | undefined, code: number | undefined): string => {
  const { kind } = classifyWorktreeError(reason, code);
  switch (kind) {
    case 'invalid-name':
      return `${CREATE_PREFIX}errInvalidName`;
    case 'exists':
      return `${CREATE_PREFIX}errExists`;
    case 'invalid-ref':
      return `${CREATE_PREFIX}errInvalidRef`;
    case 'unsupported':
      return `${CREATE_PREFIX}errUnsupported`;
    default:
      return `${CREATE_PREFIX}errFailed`;
  }
};

/** Full i18n key for a remove-worktree rejection. */
export const removeWorktreeErrorKey = (reason: string | undefined, code: number | undefined): string => {
  const { kind } = classifyWorktreeError(reason, code);
  switch (kind) {
    case 'dirty':
      return `${REMOVE_PREFIX}errDirty`;
    case 'in-use':
      return `${REMOVE_PREFIX}errInUse`;
    case 'primary':
      return `${REMOVE_PREFIX}errPrimary`;
    case 'not-found':
      return `${REMOVE_PREFIX}errNotFound`;
    case 'unsupported':
      return `${REMOVE_PREFIX}errUnsupported`;
    default:
      return `${REMOVE_PREFIX}errFailed`;
  }
};

/** Dirty pre-check variant for the remove modal's warning block. */
export type DirtyVariant = 'clean' | 'modified' | 'untracked' | 'both' | 'unknown';

export const dirtyVariantOf = (status: ScmWorktreeStatus | undefined): DirtyVariant => {
  if (!status) return 'unknown';
  const modified = typeof status.modified === 'number' && status.modified > 0 ? status.modified : 0;
  const untracked = typeof status.untracked === 'number' && status.untracked > 0 ? status.untracked : 0;
  if (modified > 0 && untracked > 0) return 'both';
  if (modified > 0) return 'modified';
  if (untracked > 0) return 'untracked';
  if (status.dirty === true) return 'unknown';
  if (status.dirty === false) return 'clean';
  if (status.modified !== undefined || status.untracked !== undefined) return 'clean';
  return 'unknown';
};

/** Extract numeric counts from a `worktree_dirty` error's `data` payload, when present. */
export const dirtyCountsFromData = (data: unknown): { modified?: number; untracked?: number } | undefined => {
  if (!data || typeof data !== 'object') return undefined;
  const record = data as { modified?: unknown; untracked?: unknown };
  const modified = typeof record.modified === 'number' ? record.modified : undefined;
  const untracked = typeof record.untracked === 'number' ? record.untracked : undefined;
  if (modified === undefined && untracked === undefined) return undefined;
  return { modified, untracked };
};

/** Narrow the rejected branch of an outcome; helper for components/tests. */
export const isRejectedOutcome = <T>(
  outcome: ScmWorktreeOutcome<T>
): outcome is Extract<ScmWorktreeOutcome<T>, { kind: 'rejected' }> => outcome.kind === 'rejected';

export const isUnknownOutcome = <T>(
  outcome: ScmWorktreeOutcome<T>
): outcome is { kind: 'unknown'; reason: ScmUnknownReason } => outcome.kind === 'unknown';
