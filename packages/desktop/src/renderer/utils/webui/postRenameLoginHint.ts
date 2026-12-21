/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One-shot, in-memory handoff from the account-security flows to the login
 * page. Intentionally not persisted: the remembered-username storage acts as
 * the fallback across reloads.
 */
export type PostAuthLoginNotice = 'rename' | 'password';

let pendingUsername: string | null = null;
let pendingNotice: PostAuthLoginNotice | null = null;

export function setPostRenameLoginHint(username: string | null): void {
  const trimmed = typeof username === 'string' ? username.trim() : '';
  pendingUsername = trimmed.length > 0 ? trimmed : null;
  if (pendingUsername) {
    pendingNotice = 'rename';
  } else if (pendingNotice === 'rename') {
    pendingNotice = null;
  }
}

export function consumePostRenameLoginHint(): string | null {
  const value = pendingUsername;
  pendingUsername = null;
  if (value) pendingNotice = null;
  return value;
}

/** Queue a login-page notice (only `password` uses this path; rename uses the username hint). */
export function setPostAuthLoginNotice(notice: PostAuthLoginNotice | null): void {
  pendingNotice = notice;
  if (notice === 'password') pendingUsername = null;
}

export function consumePostAuthLoginNotice(): PostAuthLoginNotice | null {
  const notice = pendingNotice;
  pendingNotice = null;
  return notice;
}

export function resetPostRenameLoginHintForTest(): void {
  pendingUsername = null;
  pendingNotice = null;
}
