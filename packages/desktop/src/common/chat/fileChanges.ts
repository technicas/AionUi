/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * REQ-047 Phase 2 file-change summary normalization.
 *
 * Pure functions (no React / renderer imports): the wire payload from AionCore
 * may be partial or from an older build, so everything here is tolerant and
 * returns `null` (no card) instead of throwing when the structured fields are
 * missing. The card never guesses from free-form tool output text.
 */

import type {
  FileChangeEntryStatus,
  FileChangeOp,
  FileChangeSummaryResult,
  IFileChangeEntry,
  IFileChangeRollback,
  IFileChangeSummary,
} from './chatLib';

const OPS = new Set(['add', 'update', 'delete', 'move']);
const STATUSES = new Set(['pending', 'applied', 'failed', 'skipped', 'rolled_back', 'rollback_failed']);
const RESULTS = new Set(['applied', 'partial', 'failed', 'rolled_back', 'rollback_failed', 'pending']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function toCount(value: unknown): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.trunc(value));
  return 0;
}

function toNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeEntry(raw: unknown): IFileChangeEntry | null {
  if (!isRecord(raw)) return null;
  const path = toNonEmptyString(raw.path);
  if (!path) return null;

  const opRaw = raw.op;
  const op: FileChangeOp = typeof opRaw === 'string' && OPS.has(opRaw) ? (opRaw as FileChangeOp) : 'update';
  const statusRaw = raw.status;
  const status: FileChangeEntryStatus =
    typeof statusRaw === 'string' && STATUSES.has(statusRaw) ? (statusRaw as FileChangeEntryStatus) : 'applied';

  const entry: IFileChangeEntry = { path, op, status };
  const oldPath = toNonEmptyString(raw.old_path);
  if (oldPath) entry.old_path = oldPath;
  const added = toCount(raw.added);
  if (added !== undefined) entry.added = added;
  const removed = toCount(raw.removed);
  if (removed !== undefined) entry.removed = removed;
  if (raw.binary === true) entry.binary = true;
  if (typeof raw.diff === 'string' && raw.diff.length > 0) entry.diff = raw.diff;
  const error = toNonEmptyString(raw.error);
  if (error) entry.error = error;
  return entry;
}

function mergeCounts(left: number | undefined, right: number | undefined): number | undefined {
  if (left === undefined && right === undefined) return undefined;
  return (left ?? 0) + (right ?? 0);
}

function dedupeEntries(files: IFileChangeEntry[]): IFileChangeEntry[] {
  const byPath = new Map<string, IFileChangeEntry>();
  for (const entry of files) {
    const existing = byPath.get(entry.path);
    if (!existing) {
      byPath.set(entry.path, { ...entry });
      continue;
    }
    existing.added = mergeCounts(existing.added, entry.added);
    existing.removed = mergeCounts(existing.removed, entry.removed);
    if (!existing.error && entry.error) existing.error = entry.error;
  }
  return [...byPath.values()];
}

function deriveResult(files: IFileChangeEntry[]): FileChangeSummaryResult {
  if (files.length === 0) return 'applied';
  if (files.every((file) => file.status === 'pending')) return 'pending';
  if (files.some((file) => file.status === 'rollback_failed')) return 'rollback_failed';
  const appliedCount = files.filter((file) => file.status === 'applied').length;
  if (appliedCount === files.length) return 'applied';
  if (appliedCount > 0) return 'partial';
  if (files.some((file) => file.status === 'rolled_back')) return 'rolled_back';
  return 'failed';
}

function normalizeRollback(raw: unknown): IFileChangeRollback | undefined {
  if (!isRecord(raw)) return undefined;
  const attempted = toCount(raw.attempted);
  const restored = toCount(raw.restored);
  const failed = toCount(raw.failed);
  if (attempted === undefined && restored === undefined && failed === undefined) return undefined;
  return { attempted: attempted ?? 0, restored: restored ?? 0, failed: failed ?? 0 };
}

/** Parse a wire `file_changes` payload. Returns `null` when no usable file list exists. */
export function normalizeFileChangeSummary(raw: unknown): IFileChangeSummary | null {
  if (!isRecord(raw)) return null;
  if (!Array.isArray(raw.files)) return null;
  const normalized = raw.files.map(normalizeEntry).filter((entry): entry is IFileChangeEntry => entry !== null);
  if (normalized.length === 0) return null;
  const files = dedupeEntries(normalized);
  const resultRaw = raw.result;
  const result: FileChangeSummaryResult =
    typeof resultRaw === 'string' && RESULTS.has(resultRaw)
      ? (resultRaw as FileChangeSummaryResult)
      : deriveResult(files);
  const summary: IFileChangeSummary = { result, files };
  const rollback = normalizeRollback(raw.rollback);
  if (rollback) summary.rollback = rollback;
  return summary;
}

function detectLegacyDiffPath(diff: string, fallbackPath: string): { path: string; oldPath?: string } {
  const gitLine = /^diff --git a\/(.+) b\/(.+)$/m.exec(diff);
  if (gitLine) {
    return { path: gitLine[2].trim(), oldPath: gitLine[1].trim() };
  }
  const minus = /^--- (?:a\/)?(.+)$/m.exec(diff)?.[1]?.trim();
  const plus = /^\+\+\+ (?:b\/)?(.+)$/m.exec(diff)?.[1]?.trim();
  const isNew = /^---\s+\/dev\/null\s*$/m.test(diff) || /^new file mode /m.test(diff);
  const isDeleted = /^\+\+\+\s+\/dev\/null\s*$/m.test(diff) || /^deleted file mode /m.test(diff);
  if (isNew) return { path: plus || fallbackPath };
  if (isDeleted) return { path: minus || fallbackPath };
  return { path: plus || minus || fallbackPath, oldPath: minus && plus ? minus : undefined };
}

function countLegacyDiffLines(diff: string): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const line of diff.split('\n')) {
    if (
      line.startsWith('diff --git') ||
      line.startsWith('index ') ||
      line.startsWith('---') ||
      line.startsWith('+++') ||
      line.startsWith('@@') ||
      line.startsWith('\\')
    ) {
      continue;
    }
    if (line.startsWith('+')) added++;
    else if (line.startsWith('-')) removed++;
  }
  return { added, removed };
}

/**
 * Adapt the legacy `result_display.file_diff` shape (WriteFile / ACP diffs) to
 * a single-file v2 summary. Kept separate from the live path: old `file_summary`
 * rendering stays untouched during Phase 2.
 */
export function deriveSummaryFromLegacyDiff(diff: string, file_name: string): IFileChangeSummary {
  const { path } = detectLegacyDiffPath(diff, file_name);
  const isNew = /^---\s+\/dev\/null\s*$/m.test(diff) || /^new file mode /m.test(diff);
  const isDeleted = /^\+\+\+\s+\/dev\/null\s*$/m.test(diff) || /^deleted file mode /m.test(diff);
  const op: FileChangeOp = isNew ? 'add' : isDeleted ? 'delete' : 'update';
  const { added, removed } = countLegacyDiffLines(diff);
  return {
    result: 'applied',
    files: [{ path, op, status: 'applied', added, removed, diff }],
  };
}

/** Total additions/deletions across files, ignoring unknown counts. */
export function aggregateFileStats(files: Array<Pick<IFileChangeEntry, 'added' | 'removed'>>): {
  added: number;
  removed: number;
} {
  let added = 0;
  let removed = 0;
  for (const file of files) {
    if (typeof file.added === 'number' && Number.isFinite(file.added)) added += Math.max(0, file.added);
    if (typeof file.removed === 'number' && Number.isFinite(file.removed)) removed += Math.max(0, file.removed);
  }
  return { added, removed };
}

const toPosix = (value: string): string => value.replace(/\\/g, '/');

/** Workspace-relative display path (folders normalized to `/`). */
export function formatPathForDisplay(filePath: string, workspace?: string): string {
  const normalized = toPosix(filePath);
  if (!workspace) return normalized;
  const ws = toPosix(workspace).replace(/\/+$/, '');
  if (!ws) return normalized;
  const caseInsensitive = /^[A-Za-z]:/.test(normalized) || /^[A-Za-z]:/.test(ws);
  const left = caseInsensitive ? normalized.toLowerCase() : normalized;
  const right = caseInsensitive ? ws.toLowerCase() : ws;
  if (left.startsWith(`${right}/`) && normalized.length > ws.length + 1) {
    return normalized.slice(ws.length + 1);
  }
  return normalized;
}

/** Split a display path into file name and parent directory. */
export function splitDisplayPath(displayPath: string): { fileName: string; dir: string } {
  const idx = displayPath.lastIndexOf('/');
  if (idx < 0) return { fileName: displayPath, dir: '' };
  return { fileName: displayPath.slice(idx + 1), dir: displayPath.slice(0, idx) };
}

export type ExtractedFileChange = {
  summary: IFileChangeSummary;
  tool?: string;
  itemId?: string;
};

export type ExtractedFileChanges = {
  cards: ExtractedFileChange[];
  /** Remaining `tool_group` items when only some items carried structured changes. */
  remainingToolGroupContent?: unknown[];
};

/**
 * Extract structured file-change cards from a `tool_call` (dot path
 * `content.file_changes`) or a `tool_group` item (`item.file_changes`).
 * Anything else returns no cards — free-form tool output is never parsed.
 */
export function extractFileChanges(message: { type: string; content: unknown }): ExtractedFileChanges {
  if (message.type === 'tool_call') {
    if (!isRecord(message.content)) return { cards: [] };
    const summary = normalizeFileChangeSummary(message.content.file_changes);
    if (!summary) return { cards: [] };
    const tool = toNonEmptyString(message.content.name);
    return { cards: [{ summary, tool }] };
  }
  if (message.type === 'tool_group') {
    if (!Array.isArray(message.content)) return { cards: [] };
    const cards: ExtractedFileChange[] = [];
    const remaining: unknown[] = [];
    for (const item of message.content) {
      if (!isRecord(item)) {
        remaining.push(item);
        continue;
      }
      const summary = normalizeFileChangeSummary(item.file_changes);
      if (!summary) {
        remaining.push(item);
        continue;
      }
      cards.push({
        summary,
        tool: toNonEmptyString(item.name),
        itemId: toNonEmptyString(item.call_id),
      });
    }
    if (cards.length === 0) return { cards: [] };
    return remaining.length > 0 ? { cards, remainingToolGroupContent: remaining } : { cards };
  }
  return { cards: [] };
}
