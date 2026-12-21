/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import {
  BOOTSTRAP_SECRET_HEADER,
  LEGACY_LOCAL_MODE_WARNING,
  WEBUI_AUTH_BACKEND_ENV,
  bootstrapSecretHeaders,
  buildLegacyLocalBackendOptions,
  buildOfflineBackendOptions,
  buildOwnBackendOptions,
  generateBootstrapSecret,
  isLegacyLocalAuthBackend,
  legacyLocalModeHint,
  parseResetPasswordPayload,
  resolveWebUiBackendLaunch,
} from '../../../packages/web-cli/src/bootstrapSecret.js';

const resolveBackend = () => '/bin/aioncore';

describe('bootstrapSecret helpers', () => {
  it('generates a 64-char lowercase hex secret that differs per launch', () => {
    const first = generateBootstrapSecret();
    const second = generateBootstrapSecret();

    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(second).toMatch(/^[0-9a-f]{64}$/);
    expect(second).not.toBe(first);
  });

  it('returns the bootstrap header only when a secret is provided', () => {
    expect(bootstrapSecretHeaders(undefined)).toEqual({});
    expect(bootstrapSecretHeaders('')).toEqual({});
    expect(bootstrapSecretHeaders('abc123')).toEqual({ [BOOTSTRAP_SECRET_HEADER]: 'abc123' });
    expect(BOOTSTRAP_SECRET_HEADER).toBe('x-aioncore-bootstrap-secret');
  });

  it('builds ownBackend options with local:false and the per-launch secret', () => {
    const options = buildOwnBackendOptions(resolveBackend, 'deadbeef');

    expect(options).toEqual({
      kind: 'ownBackend',
      resolveBackend,
      local: false,
      bootstrapSecret: 'deadbeef',
    });
    expect(Object.keys(options).sort()).toEqual(['bootstrapSecret', 'kind', 'local', 'resolveBackend']);
  });

  it('builds offline reset options with local:true and no bootstrap secret', () => {
    const options = buildOfflineBackendOptions(resolveBackend);

    expect(options).toEqual({ kind: 'ownBackend', resolveBackend, local: true });
    expect('bootstrapSecret' in options).toBe(false);
  });

  it('parses nested and top-level reset-password payload fields', () => {
    expect(parseResetPasswordPayload({ data: { new_password: 'Pw', username: 'boss' } })).toEqual({
      newPassword: 'Pw',
      username: 'boss',
    });
    expect(parseResetPasswordPayload({ new_password: 'Top', username: 'top-user' })).toEqual({
      newPassword: 'Top',
      username: 'top-user',
    });
    expect(parseResetPasswordPayload({ data: {} })).toEqual({ newPassword: undefined, username: undefined });
  });
});

describe('AIONUI_WEBUI_AUTH_BACKEND legacy local fallback', () => {
  it('only treats the exact value "0" as the legacy local fallback', () => {
    expect(WEBUI_AUTH_BACKEND_ENV).toBe('AIONUI_WEBUI_AUTH_BACKEND');
    expect(isLegacyLocalAuthBackend({ [WEBUI_AUTH_BACKEND_ENV]: '0' })).toBe(true);
    for (const env of [
      {},
      { [WEBUI_AUTH_BACKEND_ENV]: '' },
      { [WEBUI_AUTH_BACKEND_ENV]: '1' },
      { [WEBUI_AUTH_BACKEND_ENV]: 'true' },
      { [WEBUI_AUTH_BACKEND_ENV]: 'false' },
      { [WEBUI_AUTH_BACKEND_ENV]: ' 0 ' },
      { [WEBUI_AUTH_BACKEND_ENV]: '00' },
    ]) {
      expect(isLegacyLocalAuthBackend(env), JSON.stringify(env)).toBe(false);
    }
  });

  it('builds legacy local backend options with local:true and no secret', () => {
    const options = buildLegacyLocalBackendOptions(resolveBackend);
    expect(options).toEqual({ kind: 'ownBackend', resolveBackend, local: true });
    expect('bootstrapSecret' in options).toBe(false);
  });

  it('resolves env=0 to legacy local + no secret + warning', () => {
    const createSecret = vi.fn(() => 'should-not-be-used');
    const launch = resolveWebUiBackendLaunch(resolveBackend, { [WEBUI_AUTH_BACKEND_ENV]: '0' }, createSecret);

    expect(createSecret).not.toHaveBeenCalled();
    expect(launch.legacyLocalMode).toBe(true);
    expect(launch.bootstrapSecret).toBeUndefined();
    expect('bootstrapSecret' in launch).toBe(false);
    expect(launch.backendOptions).toEqual({ kind: 'ownBackend', resolveBackend, local: true });
    expect('bootstrapSecret' in launch.backendOptions).toBe(false);
    expect(launch.warning).toBe(LEGACY_LOCAL_MODE_WARNING);
    expect(launch.warning).toContain('legacy local mode');
    expect(launch.warning).toContain('Remote access');
  });

  it.each([undefined, '', '1', 'true', 'yes', 'off'])(
    'keeps authenticated mode (local:false + secret) when env=%s',
    (value) => {
      const env: Record<string, string | undefined> = value === undefined ? {} : { [WEBUI_AUTH_BACKEND_ENV]: value };
      const createSecret = vi.fn(() => 'fresh-secret');
      const launch = resolveWebUiBackendLaunch(resolveBackend, env, createSecret);

      expect(createSecret).toHaveBeenCalledTimes(1);
      expect(launch.legacyLocalMode).toBe(false);
      expect(launch.bootstrapSecret).toBe('fresh-secret');
      expect(launch.warning).toBeUndefined();
      expect(launch.backendOptions).toEqual({
        kind: 'ownBackend',
        resolveBackend,
        local: false,
        bootstrapSecret: 'fresh-secret',
      });
    }
  );

  it('prints a first-launch hint instead of the reset flow in legacy mode', () => {
    const hint = legacyLocalModeHint('aionui-web resetpass');
    expect(hint).toContain('Legacy local mode');
    expect(hint).toContain('no login');
    expect(hint).toContain('aionui-web resetpass');
  });
});
