/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomBytes } from 'node:crypto';

/** Header carrying the per-launch bootstrap secret to aioncore (never logged). */
export const BOOTSTRAP_SECRET_HEADER = 'x-aioncore-bootstrap-secret';

/** Per-launch 32-byte random hex secret for the authenticated WebUI backend. */
export function generateBootstrapSecret(): string {
  return randomBytes(32).toString('hex');
}

/** Build request headers for bootstrap-gated endpoints. */
export function bootstrapSecretHeaders(secret?: string): Record<string, string> {
  return secret ? { [BOOTSTRAP_SECRET_HEADER]: secret } : {};
}

/** Own-backend launch options for an authenticated (local:false) backend. */
export function buildOwnBackendOptions(
  resolveBackend: () => string,
  bootstrapSecret: string
): { kind: 'ownBackend'; resolveBackend: () => string; local: false; bootstrapSecret: string } {
  return {
    kind: 'ownBackend',
    resolveBackend,
    local: false,
    bootstrapSecret,
  };
}

/** Own-backend options for an offline local password reset (loopback, no secret). */
export function buildOfflineBackendOptions(resolveBackend: () => string): {
  kind: 'ownBackend';
  resolveBackend: () => string;
  local: true;
} {
  return {
    kind: 'ownBackend',
    resolveBackend,
    local: true,
  };
}

export type ResetPasswordPayload = {
  data?: { new_password?: string; username?: string };
  new_password?: string;
  username?: string;
};

export type ParsedResetPassword = {
  newPassword?: string;
  username?: string;
};

/** Parse nested or top-level reset-password response fields. */
export function parseResetPasswordPayload(payload: ResetPasswordPayload): ParsedResetPassword {
  return {
    newPassword: payload.data?.new_password ?? payload.new_password,
    username: payload.data?.username ?? payload.username,
  };
}
