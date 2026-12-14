/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

/**
 * Append scanned nvm bin directories to an existing PATH without shadowing it.
 * Entries are deduplicated by exact string match (never substring), and empty
 * segments in the current PATH are dropped.
 */
export function appendNvmBinPaths(currentPath: string, nvmBinPaths: string[]): string {
  const currentEntries = currentPath.split(path.delimiter).filter((entry) => entry.length > 0);
  const missingPaths = nvmBinPaths.filter((binPath) => !currentEntries.includes(binPath));
  if (missingPaths.length === 0) return currentPath;

  return [...currentEntries, ...missingPaths].join(path.delimiter);
}

export function resolveNvmDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.NVM_DIR || path.join(env.HOME || '', '.nvm');
}

/** List installed nvm bin directories newest-first by numeric version. */
export function listNvmBinPaths(nvmDir: string = resolveNvmDir()): string[] {
  const versionsDir = path.join(nvmDir, 'versions', 'node');

  try {
    return readdirSync(versionsDir)
      .toSorted((a, b) => b.localeCompare(a, undefined, { numeric: true }))
      .map((version) => path.join(versionsDir, version, 'bin'))
      .filter((binPath) => existsSync(binPath));
  } catch {
    return [];
  }
}

// Scanned nvm bins are fallbacks: they go after the PATH resolved from the user's shell so they
// never shadow the Node version or CLI the user selected there.
export function supplementNvmProcessPath(env: NodeJS.ProcessEnv = process.env): string {
  env.PATH = appendNvmBinPaths(env.PATH || '', listNvmBinPaths(resolveNvmDir(env)));
  return env.PATH;
}
