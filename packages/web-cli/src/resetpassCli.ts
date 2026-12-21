/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure argument/env resolution for `scripts/resetpass.ts` (standalone
 * `bun run resetpass` entry). Kept side-effect free (no mkdir/process) so the
 * entry's flag parsing and path/port derivation are unit-testable.
 */

import os from 'node:os';
import path from 'node:path';

export const RESETPASS_FLAGS_WITH_VALUES = new Set(['--data-dir', '--port']);

export type ResetpassCliOptions = {
  username: string;
  workDir: string;
  webuiPort: number;
  logDir: string;
};

function getFlag(argv: string[], name: string): string | undefined {
  const idx = argv.indexOf(name);
  if (idx === -1) return undefined;
  const next = argv[idx + 1];
  return next && !next.startsWith('--') ? next : undefined;
}

export function resolveResetpassWorkDir(
  argv: string[],
  env: Record<string, string | undefined>,
  homeDir: string = os.homedir()
): string {
  const override = getFlag(argv, '--data-dir') ?? env.AIONUI_DATA_DIR;
  if (override && override.trim().length > 0) {
    return path.resolve(override);
  }
  const suffix = env.NODE_ENV === 'production' ? '' : env.AIONUI_MULTI_INSTANCE === '1' ? '-dev-2' : '-dev';
  return path.join(homeDir, `.aionui-web${suffix}`);
}

export function resolveResetpassPort(argv: string[], env: Record<string, string | undefined>): number {
  const cli = getFlag(argv, '--port');
  if (cli && /^\d+$/.test(cli)) return Number(cli);
  const envPort = env.AIONUI_PORT ?? env.PORT;
  if (envPort && /^\d+$/.test(envPort)) return Number(envPort);
  if (env.NODE_ENV === 'production') return 25808;
  if (env.AIONUI_MULTI_INSTANCE === '1') return 25810;
  return 25809;
}

// Skip flag values (e.g. `--data-dir /some/path`) so they don't get picked up
// as the username positional argument.
export function resolveResetpassUsername(argv: string[]): string {
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      if (RESETPASS_FLAGS_WITH_VALUES.has(arg)) i++; // skip the flag's value too
      continue;
    }
    positional.push(arg);
  }
  return positional[0] || 'admin';
}

export function resolveResetpassCliOptions(
  argv: string[],
  env: Record<string, string | undefined>,
  homeDir: string = os.homedir()
): ResetpassCliOptions {
  const workDir = resolveResetpassWorkDir(argv, env, homeDir);
  return {
    username: resolveResetpassUsername(argv),
    workDir,
    webuiPort: resolveResetpassPort(argv, env),
    logDir: env.AIONUI_LOG_DIR ?? path.join(workDir, 'logs'),
  };
}
