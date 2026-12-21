/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  resolveResetpassCliOptions,
  resolveResetpassPort,
  resolveResetpassUsername,
  resolveResetpassWorkDir,
} from '../../../packages/web-cli/src/resetpassCli.js';

const HOME = path.resolve('/home/tester');

describe('scripts/resetpass.ts CLI resolution', () => {
  it('defaults to dev work dir, dev port and admin user', () => {
    expect(resolveResetpassCliOptions([], {}, HOME)).toEqual({
      username: 'admin',
      workDir: path.join(HOME, '.aionui-web-dev'),
      webuiPort: 25809,
      logDir: path.join(HOME, '.aionui-web-dev', 'logs'),
    });
  });

  it('uses production and multi-instance variants', () => {
    expect(resolveResetpassCliOptions([], { NODE_ENV: 'production' }, HOME)).toMatchObject({
      workDir: path.join(HOME, '.aionui-web'),
      webuiPort: 25808,
    });
    expect(resolveResetpassCliOptions([], { AIONUI_MULTI_INSTANCE: '1' }, HOME)).toMatchObject({
      workDir: path.join(HOME, '.aionui-web-dev-2'),
      webuiPort: 25810,
    });
  });

  it('honors --data-dir and AIONUI_DATA_DIR over the default work dir', () => {
    expect(resolveResetpassWorkDir(['--data-dir', '/srv/data'], {}, HOME)).toBe(path.resolve('/srv/data'));
    expect(resolveResetpassWorkDir([], { AIONUI_DATA_DIR: '/env/data' }, HOME)).toBe(path.resolve('/env/data'));
    expect(resolveResetpassWorkDir(['--data-dir', '/cli/data'], { AIONUI_DATA_DIR: '/env/data' }, HOME)).toBe(
      path.resolve('/cli/data')
    );
  });

  it('resolves the probe port with --port > AIONUI_PORT > PORT > mode default', () => {
    expect(resolveResetpassPort(['--port', '4000'], { AIONUI_PORT: '5000' })).toBe(4000);
    expect(resolveResetpassPort([], { AIONUI_PORT: '5000', PORT: '6000' })).toBe(5000);
    expect(resolveResetpassPort([], { PORT: '6000' })).toBe(6000);
    expect(resolveResetpassPort(['--port', 'nope'], { NODE_ENV: 'production' })).toBe(25808);
    expect(resolveResetpassPort([], { AIONUI_MULTI_INSTANCE: '1' })).toBe(25810);
  });

  it('skips flag values when picking the positional username', () => {
    expect(resolveResetpassUsername([])).toBe('admin');
    expect(resolveResetpassUsername(['alice'])).toBe('alice');
    expect(resolveResetpassUsername(['--data-dir', '/srv/data', 'bob', '--port', '4000'])).toBe('bob');
    expect(resolveResetpassUsername(['--port', '4000'])).toBe('admin');
  });

  it('lets AIONUI_LOG_DIR override the derived log dir', () => {
    const resolved = resolveResetpassCliOptions(
      ['--data-dir', '/srv/data'],
      { AIONUI_LOG_DIR: '/var/log/aionui' },
      HOME
    );
    expect(resolved.workDir).toBe(path.resolve('/srv/data'));
    expect(resolved.logDir).toBe('/var/log/aionui');
  });
});
