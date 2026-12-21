/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Process-level check for the standalone `aionui-web` CLI remote entry. Spawns
 * the real entry with `--remote` and no backend binary, so it runs the
 * frontend-only path where the static server's auth capability probe must
 * refuse to bind 0.0.0.0 and the process must exit non-zero.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const bunAvailable = spawnSync('bun', ['--version'], { encoding: 'utf8' }).status === 0;
const itWithBun = bunAvailable ? it : it.skip;

describe('aionui-web --remote process entry', () => {
  itWithBun(
    'exits non-zero with the auth guard message instead of binding 0.0.0.0',
    () => {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aionui-web-remote-'));
      const staticDir = path.join(tmp, 'static');
      const dataDir = path.join(tmp, 'data');
      fs.mkdirSync(staticDir, { recursive: true });
      fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><title>test</title>');
      try {
        const result = spawnSync(
          'bun',
          [
            path.join(repoRoot, 'packages/web-cli/src/index.ts'),
            'start',
            '--remote',
            '--port',
            '0',
            '--no-open',
            '--static-dir',
            staticDir,
            '--backend-bin',
            path.join(tmp, 'missing-aioncore'),
            '--data-dir',
            dataDir,
          ],
          { encoding: 'utf8', timeout: 30000, cwd: repoRoot }
        );
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('Remote WebUI requires an authenticated backend');
        expect(result.stdout).not.toContain('AionUi WebUI is ready');
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    },
    40000
  );

  itWithBun(
    'still rejects --remote when AIONUI_WEBUI_AUTH_BACKEND=0 falls back to local mode',
    () => {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aionui-web-remote-legacy-'));
      const staticDir = path.join(tmp, 'static');
      const dataDir = path.join(tmp, 'data');
      fs.mkdirSync(staticDir, { recursive: true });
      fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><title>test</title>');
      try {
        const result = spawnSync(
          'bun',
          [
            path.join(repoRoot, 'packages/web-cli/src/index.ts'),
            'start',
            '--remote',
            '--port',
            '0',
            '--no-open',
            '--static-dir',
            staticDir,
            '--backend-bin',
            path.join(tmp, 'missing-aioncore'),
            '--data-dir',
            dataDir,
          ],
          {
            encoding: 'utf8',
            timeout: 30000,
            cwd: repoRoot,
            env: { ...process.env, AIONUI_WEBUI_AUTH_BACKEND: '0' },
          }
        );
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('AIONUI_WEBUI_AUTH_BACKEND=0');
        expect(result.stderr).toContain('Remote WebUI requires an authenticated backend');
        expect(result.stdout).not.toContain('AionUi WebUI is ready');
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    },
    40000
  );
});
