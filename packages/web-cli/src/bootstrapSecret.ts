/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { randomBytes } from 'node:crypto';

/** Header carrying the per-launch bootstrap secret to aioncore (never logged). */
export const BOOTSTRAP_SECRET_HEADER = 'x-aioncore-bootstrap-secret';

/** Env var selecting the legacy unauthenticated local backend when set to "0". */
export const WEBUI_AUTH_BACKEND_ENV = 'AIONUI_WEBUI_AUTH_BACKEND';

export const LEGACY_LOCAL_MODE_WARNING =
  '[aionui-web] WARNING: AIONUI_WEBUI_AUTH_BACKEND=0 — falling back to legacy local mode (loopback only, unauthenticated). Remote access (--remote / AIONUI_ALLOW_REMOTE) is still rejected by the WebUI host.';

/** First-launch hint printed instead of the authenticated reset-password flow. */
export function legacyLocalModeHint(resetCommand: string): string {
  return `[aionui-web] Legacy local mode: loopback requests need no login. If you switch back to the authenticated backend, stop this process and run \`${resetCommand}\` to set an admin password.`;
}

/**
 * Only the exact value `"0"` opts into the legacy local backend. Unset, empty,
 * or any other value keeps the authenticated (`local:false` + secret) backend.
 */
export function isLegacyLocalAuthBackend(env: Record<string, string | undefined> = process.env): boolean {
  return env[WEBUI_AUTH_BACKEND_ENV] === '0';
}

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

/** Own-backend options for the legacy local fallback (`AIONUI_WEBUI_AUTH_BACKEND=0`). */
export function buildLegacyLocalBackendOptions(resolveBackend: () => string): {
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

export type WebUiBackendOptions =
  | { kind: 'ownBackend'; resolveBackend: () => string; local: true }
  | { kind: 'ownBackend'; resolveBackend: () => string; local: false; bootstrapSecret: string };

export type WebUiBackendLaunch = {
  backendOptions: WebUiBackendOptions;
  /** Present only in authenticated mode; the legacy local fallback has no secret. */
  bootstrapSecret?: string;
  legacyLocalMode: boolean;
  warning?: string;
};

/**
 * Resolve the WebUI backend launch from the environment.
 * - `AIONUI_WEBUI_AUTH_BACKEND=0` → legacy `local:true` without a bootstrap secret
 * - default / any other value → authenticated `local:false` with a fresh secret
 */
export function resolveWebUiBackendLaunch(
  resolveBackend: () => string,
  env: Record<string, string | undefined> = process.env,
  createSecret: () => string = generateBootstrapSecret
): WebUiBackendLaunch {
  if (isLegacyLocalAuthBackend(env)) {
    return {
      backendOptions: buildLegacyLocalBackendOptions(resolveBackend),
      legacyLocalMode: true,
      warning: LEGACY_LOCAL_MODE_WARNING,
    };
  }
  const bootstrapSecret = createSecret();
  return {
    backendOptions: buildOwnBackendOptions(resolveBackend, bootstrapSecret),
    bootstrapSecret,
    legacyLocalMode: false,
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
