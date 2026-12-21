#!/usr/bin/env bun
/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pure Node/Bun CLI — resets the WebUI admin password for the standalone
 * `bun run webui` host (independent of Electron).
 *
 * After the M6 auth cleanup, SQLite `users` is the single source of truth.
 * Two paths:
 *   1. A `bun run webui` running in **local** mode on the probe port → reach its
 *      reverse-proxied /api/webui/reset-password directly.
 *   2. No webui running → spawn a short-lived local (local:true) aioncore
 *      against the same data-dir, POST /api/webui/reset-password, and stop the
 *      backend. This offline path works on both Phase 1 and older AionCore builds.
 *
 * If an **authenticated** WebUI is running, this CLI fails fast: its per-launch
 * bootstrap secret is unavailable here, and AionCore holds an exclusive
 * data-directory instance lock (flock) for the running server's lifetime so a
 * second backend cannot start. Stop the running WebUI first.
 *
 * Usage:
 *   bun run resetpass                 # default work dir
 *   bun run resetpass --data-dir /x   # custom work dir
 *   AIONUI_DATA_DIR=/x bun run resetpass
 *   NODE_ENV=production bun run resetpass
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runResetPass } from '../packages/web-cli/src/resetpassRunner.js';
import { resolveResetpassCliOptions } from '../packages/web-cli/src/resetpassCli.js';

const BACKEND_BINARY = process.platform === 'win32' ? 'aioncore.exe' : 'aioncore';

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), '..');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

const log = {
  info: (msg: string) => console.log(`${colors.blue}i${colors.reset} ${msg}`),
  success: (msg: string) => console.log(`${colors.green}OK${colors.reset} ${msg}`),
  error: (msg: string) => console.log(`${colors.red}ERR${colors.reset} ${msg}`),
  warning: (msg: string) => console.log(`${colors.yellow}WARN${colors.reset} ${msg}`),
  highlight: (msg: string) => console.log(`${colors.cyan}${colors.bright}${msg}${colors.reset}`),
};

function resolveBackendBinary(): string {
  if (process.env.AIONUI_BACKEND_BIN) return process.env.AIONUI_BACKEND_BIN;

  const bundledBase = process.env.AIONUI_BACKEND_BUNDLED_DIR ?? path.join(repoRoot, 'resources', 'bundled-aioncore');
  const runtimeKey = `${process.platform}-${process.arch}`;
  const bundled = path.join(bundledBase, runtimeKey, BACKEND_BINARY);
  if (fs.existsSync(bundled)) return bundled;

  try {
    const cmd = process.platform === 'win32' ? `where ${BACKEND_BINARY}` : `which ${BACKEND_BINARY}`;
    const found = execSync(cmd, { encoding: 'utf-8', timeout: 5000 }).trim().split(/\r?\n/)[0];
    if (found && fs.existsSync(found)) return found;
  } catch {
    // fall through
  }

  throw new Error(
    `Cannot find "${BACKEND_BINARY}". Set AIONUI_BACKEND_BIN, put it on PATH, or place it at ${bundled}.`
  );
}

async function main(): Promise<void> {
  // Same resolution as scripts/webui.ts:resolveBackendDataDir — keep both in
  // sync so `bun run webui` and `bun run resetpass` always target the same
  // SQLite DB. See resetpassCli.ts for the flag/env precedence.
  const { username, workDir, webuiPort, logDir } = resolveResetpassCliOptions(process.argv.slice(2), process.env);
  fs.mkdirSync(workDir, { recursive: true });
  fs.mkdirSync(logDir, { recursive: true });

  log.info(`Target user: ${username} (advisory — operates on system_default_user)`);
  log.info(`Work dir   : ${workDir}`);

  const exitCode = await runResetPass({
    workDir,
    webuiPort,
    logDir,
    resourcesPath: repoRoot,
    log,
    resolveBackendBin: resolveBackendBinary,
  });
  if (exitCode !== 0) {
    process.exitCode = exitCode;
  }
}

void main();
