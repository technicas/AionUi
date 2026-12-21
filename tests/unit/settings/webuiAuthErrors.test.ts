/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  mapChangePasswordError,
  mapChangeUsernameError,
  mapQrTokenError,
  isCurrentPasswordMessage,
} from '@/renderer/utils/webui/webuiAuthErrors';

const t = (key: string) => key;

const backendError = (status: number, backendMessage = '', code = 'UNAUTHORIZED') =>
  Object.assign(new Error(backendMessage), {
    name: 'BackendHttpError',
    status,
    backendMessage,
    code,
  });

describe('isCurrentPasswordMessage', () => {
  it('matches case-insensitively and ignores unrelated messages', () => {
    expect(isCurrentPasswordMessage('Current password is incorrect')).toBe(true);
    expect(isCurrentPasswordMessage('current PASSWORD wrong')).toBe(true);
    expect(isCurrentPasswordMessage('Token expired')).toBe(false);
    expect(isCurrentPasswordMessage('')).toBe(false);
  });
});

describe('mapChangeUsernameError', () => {
  it('maps wrong current password 401 to the password field', () => {
    expect(mapChangeUsernameError(backendError(401, 'Current password is incorrect'), t)).toEqual({
      target: 'currentPassword',
      messageKey: 'settings.webui.currentPasswordIncorrect',
      message: 'settings.webui.currentPasswordIncorrect',
    });
  });

  it('maps other 401 responses to session invalidation', () => {
    expect(mapChangeUsernameError(backendError(401, 'Token expired'), t)).toEqual({
      target: 'session',
      messageKey: 'settings.webui.sessionExpired',
      message: 'settings.webui.sessionExpired',
    });
    expect(mapChangeUsernameError(backendError(401, ''), t).target).toBe('session');
  });

  it('maps 400 and 409 to the username field', () => {
    expect(mapChangeUsernameError(backendError(400, 'Invalid username', 'BAD_REQUEST'), t)).toEqual({
      target: 'newUsername',
      messageKey: 'settings.webui.usernameInvalid',
      message: 'settings.webui.usernameInvalid',
    });
    expect(mapChangeUsernameError(backendError(409, 'Conflict', 'CONFLICT'), t)).toEqual({
      target: 'newUsername',
      messageKey: 'settings.webui.usernameTaken',
      message: 'settings.webui.usernameTaken',
    });
    expect(mapChangeUsernameError(backendError(400, '', ''), t).target).toBe('newUsername');
    expect(mapChangeUsernameError(backendError(409, '', ''), t).target).toBe('newUsername');
  });

  it('maps 403 CSRF and external accounts to banners', () => {
    expect(mapChangeUsernameError(backendError(403, 'CSRF token validation failed', 'CSRF_INVALID'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.csrfError',
      message: 'settings.webui.csrfError',
    });
    expect(
      mapChangeUsernameError(backendError(403, 'Usernames of external accounts cannot be changed here', 'FORBIDDEN'), t)
    ).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.externalAccountUnsupported',
      message: 'settings.webui.externalAccountUnsupported',
    });
    expect(mapChangeUsernameError(backendError(403, '', ''), t).messageKey).toBe(
      'settings.webui.externalAccountUnsupported'
    );
  });

  it('maps 429, 5xx, network, and malformed errors to banners', () => {
    expect(mapChangeUsernameError(backendError(429, 'Too many requests', 'RATE_LIMITED'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.tooManyAttempts',
      message: 'settings.webui.tooManyAttempts',
    });
    expect(mapChangeUsernameError(backendError(500, 'Internal error', 'INTERNAL_ERROR'), t).messageKey).toBe(
      'settings.webui.usernameChangeFailed'
    );
    expect(mapChangeUsernameError(new Error('network down'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.usernameChangeFailed',
      message: 'settings.webui.usernameChangeFailed',
    });
    expect(mapChangeUsernameError(null, t).messageKey).toBe('settings.webui.usernameChangeFailed');
  });
});

describe('mapQrTokenError', () => {
  it('maps wrong current password 401 to the password field', () => {
    expect(mapQrTokenError(backendError(401, 'Current password is incorrect'), t)).toEqual({
      target: 'currentPassword',
      messageKey: 'settings.webui.currentPasswordIncorrect',
      message: 'settings.webui.currentPasswordIncorrect',
    });
  });

  it('maps other 401 to session invalidation', () => {
    expect(mapQrTokenError(backendError(401, 'Unauthorized'), t)).toEqual({
      target: 'session',
      messageKey: 'settings.webui.sessionExpired',
      message: 'settings.webui.sessionExpired',
    });
  });

  it('maps 400 required to currentPasswordRequired and other 400 to banner', () => {
    expect(mapQrTokenError(backendError(400, 'Current password is required', 'BAD_REQUEST'), t)).toEqual({
      target: 'currentPassword',
      messageKey: 'settings.webui.currentPasswordRequired',
      message: 'settings.webui.currentPasswordRequired',
    });
    expect(mapQrTokenError(backendError(400, 'Password must not exceed 128 characters', 'BAD_REQUEST'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.qrGenerateFailed',
      message: 'settings.webui.qrGenerateFailed',
    });
  });

  it('maps 403/429 and fallback errors', () => {
    expect(mapQrTokenError(backendError(403, 'CSRF token validation failed', 'CSRF_INVALID'), t).messageKey).toBe(
      'settings.webui.csrfError'
    );
    expect(
      mapQrTokenError(backendError(403, 'QR login tokens can only be generated for local accounts', 'FORBIDDEN'), t)
        .messageKey
    ).toBe('settings.webui.externalAccountUnsupported');
    expect(mapQrTokenError(backendError(429, '', 'RATE_LIMITED'), t).messageKey).toBe('settings.webui.tooManyAttempts');
    expect(mapQrTokenError(backendError(500, 'boom', 'INTERNAL_ERROR'), t).messageKey).toBe(
      'settings.webui.qrGenerateFailed'
    );
    expect(mapQrTokenError(new Error('timeout'), t).messageKey).toBe('settings.webui.qrGenerateFailed');
    expect(mapQrTokenError(backendError(400, '', ''), t).messageKey).toBe('settings.webui.qrGenerateFailed');
  });
});

describe('mapChangePasswordError', () => {
  it('maps wrong current password 401 to currentPassword', () => {
    expect(mapChangePasswordError(backendError(401, 'Current password is incorrect'), t)).toEqual({
      target: 'currentPassword',
      messageKey: 'settings.webui.currentPasswordIncorrect',
      message: 'settings.webui.currentPasswordIncorrect',
    });
    expect(mapChangePasswordError(backendError(401, 'CURRENT PASSWORD is wrong'), t).target).toBe('currentPassword');
  });

  it('maps other 401 to session invalidation', () => {
    expect(mapChangePasswordError(backendError(401, 'Token expired'), t)).toEqual({
      target: 'session',
      messageKey: 'settings.webui.sessionExpired',
      message: 'settings.webui.sessionExpired',
    });
  });

  it('maps 403 and 429 banners', () => {
    expect(mapChangePasswordError(backendError(403, 'CSRF token validation failed', 'CSRF_INVALID'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.csrfError',
      message: 'settings.webui.csrfError',
    });
    expect(mapChangePasswordError(backendError(403, 'external', 'FORBIDDEN'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.externalAccountUnsupported',
      message: 'settings.webui.externalAccountUnsupported',
    });
    expect(mapChangePasswordError(backendError(429, '', 'RATE_LIMITED'), t)).toEqual({
      target: 'banner',
      messageKey: 'settings.webui.tooManyAttempts',
      message: 'settings.webui.tooManyAttempts',
    });
  });

  it('maps weak-password 400 messages to newPassword', () => {
    expect(
      mapChangePasswordError(backendError(400, 'Password must be at least 8 characters', 'BAD_REQUEST'), t)
    ).toEqual({
      target: 'newPassword',
      messageKey: 'settings.webui.passwordTooShort',
      message: 'settings.webui.passwordTooShort',
    });
    expect(mapChangePasswordError(backendError(400, 'Password must not exceed 128 characters'), t)).toEqual({
      target: 'newPassword',
      messageKey: 'settings.webui.passwordTooLong',
      message: 'settings.webui.passwordTooLong',
    });
    expect(mapChangePasswordError(backendError(400, 'Password is too common'), t)).toEqual({
      target: 'newPassword',
      messageKey: 'settings.webui.passwordTooCommon',
      message: 'settings.webui.passwordTooCommon',
    });
  });

  it('maps legacy password error codes to newPassword', () => {
    expect(mapChangePasswordError(backendError(400, '', 'PASSWORD_TOO_SHORT'), t).messageKey).toBe(
      'settings.webui.passwordTooShort'
    );
    expect(mapChangePasswordError(backendError(400, '', 'PASSWORD_TOO_LONG'), t).messageKey).toBe(
      'settings.webui.passwordTooLong'
    );
    expect(mapChangePasswordError(backendError(400, '', 'PASSWORD_TOO_COMMON'), t).messageKey).toBe(
      'settings.webui.passwordTooCommon'
    );
  });

  it('falls back to passwordChangeFailed banner for other 400, 5xx, network and malformed errors', () => {
    for (const err of [
      backendError(400, 'Some other validation error', 'BAD_REQUEST'),
      backendError(500, 'Internal error', 'INTERNAL_ERROR'),
      new Error('network down'),
      null,
    ]) {
      expect(mapChangePasswordError(err, t)).toEqual({
        target: 'banner',
        messageKey: 'settings.webui.passwordChangeFailed',
        message: 'settings.webui.passwordChangeFailed',
      });
    }
    expect(mapChangePasswordError(backendError(400, '', ''), t).messageKey).toBe('settings.webui.passwordChangeFailed');
  });
});
