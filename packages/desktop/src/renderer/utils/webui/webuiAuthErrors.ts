/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { isBackendHttpError } from '@/common/adapter/httpBridge';

export type WebUiAuthErrorTarget = 'newUsername' | 'currentPassword' | 'banner' | 'session';

export type WebUiAuthError = {
  target: WebUiAuthErrorTarget;
  messageKey: string;
  message: string;
};

type Translate = (key: string) => string;

const CURRENT_PASSWORD_PATTERN = /current password/i;

export const isCurrentPasswordMessage = (message: string): boolean => CURRENT_PASSWORD_PATTERN.test(message ?? '');

const error = (target: WebUiAuthErrorTarget, messageKey: string, t: Translate): WebUiAuthError => ({
  target,
  messageKey,
  message: t(messageKey),
});

const mapCommonError = (err: unknown, t: Translate): WebUiAuthError | null => {
  if (!isBackendHttpError(err)) return null;
  const status = typeof err.status === 'number' ? err.status : 0;
  const code = typeof err.code === 'string' ? err.code : '';
  const backendMessage = typeof err.backendMessage === 'string' ? err.backendMessage : '';

  if (status === 401) {
    if (isCurrentPasswordMessage(backendMessage)) {
      return error('currentPassword', 'settings.webui.currentPasswordIncorrect', t);
    }
    return error('session', 'settings.webui.sessionExpired', t);
  }
  if (status === 403) {
    if (code === 'CSRF_INVALID') {
      return error('banner', 'settings.webui.csrfError', t);
    }
    return error('banner', 'settings.webui.externalAccountUnsupported', t);
  }
  if (status === 429 || code === 'RATE_LIMITED') {
    return error('banner', 'settings.webui.tooManyAttempts', t);
  }
  return null;
};

/** Map `POST /api/auth/change-username` failures to UI error targets. */
export function mapChangeUsernameError(err: unknown, t: Translate): WebUiAuthError {
  const common = mapCommonError(err, t);
  if (common) return common;
  if (isBackendHttpError(err)) {
    const status = typeof err.status === 'number' ? err.status : 0;
    const code = typeof err.code === 'string' ? err.code : '';
    if (status === 400) {
      return error('newUsername', 'settings.webui.usernameInvalid', t);
    }
    if (status === 409 || code === 'CONFLICT') {
      return error('newUsername', 'settings.webui.usernameTaken', t);
    }
  }
  return error('banner', 'settings.webui.usernameChangeFailed', t);
}

/** Map `POST /api/auth/generate-qr-token` failures to UI error targets. */
export function mapQrTokenError(err: unknown, t: Translate): WebUiAuthError {
  const common = mapCommonError(err, t);
  if (common) return common;
  if (isBackendHttpError(err)) {
    const status = typeof err.status === 'number' ? err.status : 0;
    const backendMessage = typeof err.backendMessage === 'string' ? err.backendMessage : '';
    if (status === 400 && /required/i.test(backendMessage)) {
      return error('currentPassword', 'settings.webui.currentPasswordRequired', t);
    }
  }
  return error('banner', 'settings.webui.qrGenerateFailed', t);
}
