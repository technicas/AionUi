/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Core resetpass flow for the standalone `bun run webui` host. Kept free of
 * process.argv / console side effects so the local-fast-path, offline-slow-path
 * and authenticated-WebUI fail-fast branches are unit-testable.
 */

import { startBackend, stopBackend } from '@aionui/web-host';
import { detectRunningWebUIMode, type RunningWebUIMode } from './resetPasswordTarget.js';

export type ResetPassLogger = {
  info: (msg: string) => void;
  success: (msg: string) => void;
  error: (msg: string) => void;
  warning: (msg: string) => void;
  highlight: (msg: string) => void;
};

export type ResetPassBackendHandle = {
  port: number;
  stop: () => Promise<void>;
};

export type ResetPassRunnerOptions = {
  workDir: string;
  webuiPort: number;
  logDir: string;
  resourcesPath: string;
  log: ResetPassLogger;
  resolveBackendBin: () => string;
  detectRunningMode?: (port: number) => Promise<RunningWebUIMode>;
  startLocalBackend?: (params: {
    workDir: string;
    logDir: string;
    backendBin: string;
    resourcesPath: string;
  }) => Promise<ResetPassBackendHandle>;
  resetViaProxy?: (port: number) => Promise<string>;
  resetViaBackend?: (port: number) => Promise<string>;
};

async function resetPasswordVia(url: string): Promise<string> {
  const res = await fetch(url, { method: 'POST' });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`reset-password failed (${res.status}): ${body}`);
  }
  const payload = (await res.json()) as { data?: { new_password?: string } };
  const newPassword = payload.data?.new_password;
  if (!newPassword) throw new Error('reset-password returned no new_password');
  return newPassword;
}

function printSuccess(log: ResetPassLogger, newPassword: string): void {
  log.success('Password reset successfully.');
  log.info('New password:');
  log.highlight(newPassword);
  log.info('');
  log.warning('Please change this password after next login.');
}

/**
 * Run the resetpass flow. Returns a process exit code (0 success, 1 failure).
 *
 * A running authenticated WebUI fails fast: it gates reset-password on a
 * per-launch bootstrap secret this CLI cannot know, and AionCore holds an
 * exclusive data-directory instance lock (flock) for the server lifetime, so a
 * second local backend would only fail with BOOTSTRAP_PEER_ALREADY_RUNNING.
 */
export async function runResetPass(opts: ResetPassRunnerOptions): Promise<number> {
  const detectRunningMode = opts.detectRunningMode ?? detectRunningWebUIMode;
  const resetViaProxy =
    opts.resetViaProxy ?? ((port: number) => resetPasswordVia(`http://127.0.0.1:${port}/api/webui/reset-password`));
  const resetViaBackend =
    opts.resetViaBackend ?? ((port: number) => resetPasswordVia(`http://127.0.0.1:${port}/api/webui/reset-password`));
  const startLocalBackend =
    opts.startLocalBackend ??
    (async ({ workDir, logDir, backendBin, resourcesPath }): Promise<ResetPassBackendHandle> => {
      const handle = await startBackend({
        app: {
          version: '0.0.0',
          isPackaged: false,
          resourcesPath,
          userDataPath: workDir,
        },
        resolveBackend: () => backendBin,
        dataDir: workDir,
        logDir,
        local: true,
        dirs: {
          cacheDir: workDir,
          workDir,
          logDir,
        },
      });
      return { port: handle.port, stop: () => stopBackend(handle) };
    });

  const runningMode = await detectRunningMode(opts.webuiPort);
  if (runningMode === 'auth') {
    opts.log.error(
      `Detected a running authenticated WebUI at http://127.0.0.1:${opts.webuiPort}. Cannot reset while it is running: its per-launch bootstrap secret is unavailable to this CLI, and AionCore's data-directory instance lock rejects a second backend.`
    );
    opts.log.info('Stop the running WebUI first, then re-run `bun run resetpass` (or `aionui-web resetpass`).');
    return 1;
  }

  if (runningMode === 'local') {
    opts.log.info(`Detected running local WebUI at http://127.0.0.1:${opts.webuiPort} — reusing it`);
    try {
      const newPassword = await resetViaProxy(opts.webuiPort);
      printSuccess(opts.log, newPassword);
      return 0;
    } catch (error) {
      opts.log.error(error instanceof Error ? error.message : 'Password reset failed');
      opts.log.info('Stop the running WebUI and re-run `bun run resetpass` to use the offline path.');
      return 1;
    }
  }

  let backendBin: string;
  try {
    backendBin = opts.resolveBackendBin();
  } catch (error) {
    opts.log.error('Could not locate the AionCore backend binary.');
    opts.log.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
  opts.log.info(`No running WebUI on port ${opts.webuiPort} — starting short-lived local backend`);
  opts.log.info(`Backend bin: ${backendBin}`);

  let handle: ResetPassBackendHandle;
  try {
    handle = await startLocalBackend({
      workDir: opts.workDir,
      logDir: opts.logDir,
      backendBin,
      resourcesPath: opts.resourcesPath,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      /BOOTSTRAP_PEER_ALREADY_RUNNING|PeerAlreadyRunning|already owns this data director|instance.?lock/i.test(message)
    ) {
      opts.log.error(
        'Detected a running WebUI or another AionCore process holding the data-directory instance lock; stop the running WebUI first, then re-run `bun run resetpass`.'
      );
      opts.log.error(`Backend startup detail: ${message}`);
    } else {
      opts.log.error(message || 'Failed to start backend');
    }
    return 1;
  }

  try {
    const newPassword = await resetViaBackend(handle.port);
    printSuccess(opts.log, newPassword);
    return 0;
  } catch (error) {
    opts.log.error(error instanceof Error ? error.message : 'Password reset failed');
    return 1;
  } finally {
    await handle.stop().catch((err) => {
      opts.log.warning(`backend stop failed: ${err instanceof Error ? err.message : String(err)}`);
    });
  }
}
