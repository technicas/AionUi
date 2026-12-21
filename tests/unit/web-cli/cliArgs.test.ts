/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WEBUI_PORT,
  parseCliArgs,
  resolveAllowRemote,
  resolveBackendBinary,
  resolveDataDir,
  resolveLogDir,
  resolvePort,
  resolveStaticDir,
  type CliResolveContext,
} from '../../../packages/web-cli/src/cliArgs.js';

const ctx: CliResolveContext = {
  cliRoot: path.resolve('/opt/aionui-web'),
  env: {},
  platform: 'linux',
  arch: 'x64',
  homeDir: path.resolve('/home/tester'),
};

describe('parseCliArgs', () => {
  it('defaults the command to start when no arguments are given', () => {
    const parsed = parseCliArgs([]);
    expect(parsed.command).toBe('start');
    expect(parsed.flags.size).toBe(0);
  });

  it('parses value and boolean flags after the command', () => {
    const parsed = parseCliArgs(['start', '--port', '8080', '--remote', '--open']);
    expect(parsed.command).toBe('start');
    expect(parsed.flags.get('port')).toBe('8080');
    expect(parsed.flags.get('remote')).toBe(true);
    expect(parsed.flags.get('open')).toBe(true);
  });

  it('parses the resetpass command with its flags', () => {
    const parsed = parseCliArgs(['resetpass', '--data-dir', '/data', '--backend-bin', '/bin/aioncore']);
    expect(parsed.command).toBe('resetpass');
    expect(parsed.flags.get('data-dir')).toBe('/data');
    expect(parsed.flags.get('backend-bin')).toBe('/bin/aioncore');
  });

  it('treats a flag followed by another flag as boolean', () => {
    const parsed = parseCliArgs(['start', '--remote', '--no-open']);
    expect(parsed.flags.get('remote')).toBe(true);
    expect(parsed.flags.get('no-open')).toBe(true);
  });
});

describe('resolveAllowRemote', () => {
  it('accepts --remote and truthy env values', () => {
    expect(resolveAllowRemote(new Map([['remote', true]]), {})).toBe(true);
    expect(resolveAllowRemote(new Map(), { AIONUI_ALLOW_REMOTE: 'true' })).toBe(true);
    expect(resolveAllowRemote(new Map(), { AIONUI_ALLOW_REMOTE: '1' })).toBe(true);
    expect(resolveAllowRemote(new Map(), { AIONUI_REMOTE: 'YES' })).toBe(true);
  });

  it('defaults to loopback for missing or falsey values', () => {
    expect(resolveAllowRemote(new Map(), {})).toBe(false);
    expect(resolveAllowRemote(new Map(), { AIONUI_ALLOW_REMOTE: '0' })).toBe(false);
  });
});

describe('resolvePort', () => {
  it('prefers --port, then AIONUI_PORT/PORT, then default', () => {
    expect(resolvePort(new Map([['port', '9000']]), { AIONUI_PORT: '8000' })).toBe(9000);
    expect(resolvePort(new Map(), { AIONUI_PORT: '8000', PORT: '7000' })).toBe(8000);
    expect(resolvePort(new Map(), { PORT: '7000' })).toBe(7000);
    expect(resolvePort(new Map(), {})).toBe(DEFAULT_WEBUI_PORT);
  });

  it('ignores non-numeric flag and env values', () => {
    expect(resolvePort(new Map([['port', 'abc']]), { AIONUI_PORT: '8000' })).toBe(8000);
    expect(resolvePort(new Map(), { AIONUI_PORT: 'abc' })).toBe(DEFAULT_WEBUI_PORT);
  });
});

describe('path resolution', () => {
  it('resolves backend binary: flag > env > bundled layout', () => {
    expect(resolveBackendBinary(new Map([['backend-bin', '/custom/aioncore']]), ctx)).toBe(
      path.resolve('/custom/aioncore')
    );
    expect(resolveBackendBinary(new Map(), { ...ctx, env: { AIONUI_BACKEND_BIN: '/env/aioncore' } })).toBe(
      path.resolve('/env/aioncore')
    );
    expect(resolveBackendBinary(new Map(), ctx)).toBe(
      path.join(ctx.cliRoot, 'bundled-aioncore', 'linux-x64', 'aioncore')
    );
    expect(resolveBackendBinary(new Map(), { ...ctx, platform: 'win32', arch: 'arm64' })).toBe(
      path.join(ctx.cliRoot, 'bundled-aioncore', 'win32-arm64', 'aioncore.exe')
    );
  });

  it('resolves static, data and log dirs with flag > env > default precedence', () => {
    expect(resolveStaticDir(new Map([['static-dir', '/srv/static']]), ctx)).toBe(path.resolve('/srv/static'));
    expect(resolveStaticDir(new Map(), ctx)).toBe(path.join(ctx.cliRoot, 'static'));

    expect(resolveDataDir(new Map([['data-dir', '/data']]), ctx)).toBe(path.resolve('/data'));
    expect(resolveDataDir(new Map(), { ...ctx, env: { AIONUI_DATA_DIR: '/envdata' } })).toBe(path.resolve('/envdata'));
    const defaultDataDir = resolveDataDir(new Map(), ctx);
    expect(defaultDataDir).toBe(path.join(path.resolve('/home/tester'), '.aionui-web'));

    expect(resolveLogDir(new Map([['log-dir', '/logs']]), defaultDataDir, ctx)).toBe(path.resolve('/logs'));
    expect(resolveLogDir(new Map(), defaultDataDir, { ...ctx, env: { AIONUI_LOG_DIR: '/envlogs' } })).toBe(
      path.resolve('/envlogs')
    );
    expect(resolveLogDir(new Map(), defaultDataDir, ctx)).toBe(path.join(defaultDataDir, 'logs'));
  });
});
