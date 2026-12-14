/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  BOOTSTRAP_SECRET_HEADER,
  bootstrapSecretHeaders,
  buildOfflineBackendOptions,
  buildOwnBackendOptions,
  generateBootstrapSecret,
  parseResetPasswordPayload,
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
