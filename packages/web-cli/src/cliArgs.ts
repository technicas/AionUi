/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure argument/env resolution for the `aionui-web` CLI entry. Extracted from
 * `index.ts` so the entry's parsing and precedence rules are unit-testable
 * without spawning a server.
 */

import os from 'node:os';
import path from 'node:path';

export type CliFlags = Map<string, string | true>;
export type ParsedCliArgs = { command: string; flags: CliFlags };

export type CliResolveContext = {
  cliRoot: string;
  env: Record<string, string | undefined>;
  platform: string;
  arch: string;
  homeDir?: string;
};

export const DEFAULT_WEBUI_PORT = 25808;

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  const [command = 'start', ...rest] = argv;
  const flags: CliFlags = new Map<string, string | true>();
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (!token.startsWith('--')) continue;
    const name = token.slice(2);
    const next = rest[i + 1];
    if (next && !next.startsWith('--')) {
      flags.set(name, next);
      i++;
    } else {
      flags.set(name, true);
    }
  }
  return { command, flags };
}

export function resolveBackendBinary(flags: CliFlags, ctx: CliResolveContext): string {
  const override = flags.get('backend-bin');
  if (typeof override === 'string') return path.resolve(override);
  const envOverride = ctx.env.AIONUI_BACKEND_BIN;
  if (envOverride) return path.resolve(envOverride);
  const binaryName = ctx.platform === 'win32' ? 'aioncore.exe' : 'aioncore';
  return path.join(ctx.cliRoot, 'bundled-aioncore', `${ctx.platform}-${ctx.arch}`, binaryName);
}

export function resolveStaticDir(flags: CliFlags, ctx: CliResolveContext): string {
  const override = flags.get('static-dir');
  if (typeof override === 'string') return path.resolve(override);
  return path.join(ctx.cliRoot, 'static');
}

export function resolveDataDir(flags: CliFlags, ctx: CliResolveContext): string {
  const override = flags.get('data-dir');
  if (typeof override === 'string') return path.resolve(override);
  const envOverride = ctx.env.AIONUI_DATA_DIR;
  if (envOverride) return path.resolve(envOverride);
  return path.join(ctx.homeDir ?? os.homedir(), '.aionui-web');
}

export function resolveLogDir(flags: CliFlags, dataDir: string, ctx: CliResolveContext): string {
  const override = flags.get('log-dir');
  if (typeof override === 'string') return path.resolve(override);
  const envOverride = ctx.env.AIONUI_LOG_DIR;
  if (envOverride) return path.resolve(envOverride);
  return path.join(dataDir, 'logs');
}

export function resolvePort(flags: CliFlags, env: Record<string, string | undefined>): number {
  const cli = flags.get('port');
  if (typeof cli === 'string' && /^\d+$/.test(cli)) return Number(cli);
  const envPort = env.AIONUI_PORT ?? env.PORT;
  if (envPort && /^\d+$/.test(envPort)) return Number(envPort);
  return DEFAULT_WEBUI_PORT;
}

export function resolveAllowRemote(flags: CliFlags, env: Record<string, string | undefined>): boolean {
  if (flags.has('remote')) return true;
  const value = env.AIONUI_ALLOW_REMOTE ?? env.AIONUI_REMOTE;
  if (!value) return false;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}
