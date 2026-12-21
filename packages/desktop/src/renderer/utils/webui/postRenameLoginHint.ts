/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * One-shot, in-memory hint handed from the WebUI settings rename flow to the
 * login page. Intentionally not persisted: the remembered-username storage
 * acts as the fallback across reloads.
 */
let pendingUsername: string | null = null;

export function setPostRenameLoginHint(username: string | null): void {
  const trimmed = typeof username === 'string' ? username.trim() : '';
  pendingUsername = trimmed.length > 0 ? trimmed : null;
}

export function consumePostRenameLoginHint(): string | null {
  const value = pendingUsername;
  pendingUsername = null;
  return value;
}

export function resetPostRenameLoginHintForTest(): void {
  pendingUsername = null;
}
