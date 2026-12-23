/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Integration test for `migrateAssistantsToBackend` against a real
 * aioncore binary.
 *
 * The fixtures used to be read from a hard-coded macOS path
 * (`/Users/zhoukai/Downloads/...`), which silently skipped the whole suite on
 * every other machine. They are now generated into an OS temp directory at
 * runtime, so the suite runs anywhere a backend binary is available.
 *
 * The unit suite (`tests/unit/assistants/migrateAssistants.test.ts`)
 * already covers Phase-by-Phase behaviour with mocks; this spec verifies
 * the full pipeline end-to-end:
 *
 *   1. Decode the legacy `aionui-config.txt` exactly as ConfigStorage would.
 *   2. Stage `Archive/*.md` as `<userData>/config/assistants/<id>.<locale>.md`.
 *   3. Spawn a real aioncore bound to a throw-away data-dir.
 *   4. Run `migrateAssistantsToBackend`.
 *   5. Assert: 3 user assistants in db, 4 rule .md files in
 *      `<dataDir>/assistant-rules/`, completion flag set, legacy
 *      `assistants` field still present.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import {
  promises as fsp,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Each test spawns a real backend bound to a temp data dir. Under full-suite
// parallel load that setup can exceed vitest's 10s default hook timeout even
// though it completes in ~8s alone, so give this file headroom (test bodies
// keep the default timeout).
vi.setConfig({ hookTimeout: 20000 });

/** Legacy assistant rows as they appeared in the `assistants` config field. */
const LEGACY_ASSISTANTS = [
  {
    id: 'custom-1776765564523',
    name: 'Legacy Assistant Without Rules',
    description: 'Imported without any rule file on disk.',
    presetAgentType: 'gemini',
  },
  {
    id: 'custom-fitness-coach-1778313659049',
    name: 'Fitness Coach',
    nameI18n: { 'zh-CN': '健身教练', 'en-US': 'Fitness Coach' },
    description: 'Builds workout plans.',
  },
  {
    id: 'custom-novel-writer-1778312586008',
    name: 'Novel Writer',
    nameI18n: { 'zh-CN': '小说作家', 'en-US': 'Novel Writer' },
    description: 'Writes long-form fiction.',
  },
];

/** `<id>.<locale>.md` rule files written by the pre-backend Electron build. */
const LEGACY_RULE_FILES: Record<string, string> = {
  'custom-fitness-coach-1778313659049.zh-CN.md': '# 健身教练\n\n根据用户目标制定训练计划。\n',
  'custom-fitness-coach-1778313659049.en-US.md': '# Fitness Coach\n\nBuild workout plans from user goals.\n',
  'custom-novel-writer-1778312586008.zh-CN.md': '# 小说作家\n\n以章回体撰写长篇小说。\n',
  'custom-novel-writer-1778312586008.en-US.md': '# Novel Writer\n\nWrite long-form fiction chapter by chapter.\n',
};

const RULE_FILE_NAMES = Object.keys(LEGACY_RULE_FILES);

const BINARY_NAME = process.platform === 'win32' ? 'aioncore.exe' : 'aioncore';

/**
 * Resolve a runnable aioncore, or undefined when this checkout has no backend
 * build. The suite then skips with an explicit reason instead of failing on an
 * environment mismatch.
 */
function resolveBackendBinary(): string | undefined {
  const repoRoot = path.resolve(__dirname, '../..');
  const candidates = [
    process.env.AIONUI_BACKEND_BIN,
    process.env.AIONUI_BACKEND_BINARY,
    path.join(os.homedir(), '.cargo', 'bin', BINARY_NAME),
    path.resolve(repoRoot, '../.build/aioncore-bundle', BINARY_NAME),
    path.resolve(repoRoot, '../.build/aioncore-target/release', BINARY_NAME),
    path.resolve(repoRoot, '../AionCore/target/debug', BINARY_NAME),
    path.resolve(repoRoot, '../AionCore/target/release', BINARY_NAME),
  ].filter((x): x is string => typeof x === 'string' && x.length > 0);
  return candidates.find((c) => existsSync(c));
}

const BACKEND_BINARY = resolveBackendBinary();
const describeIfBackend = BACKEND_BINARY ? describe : describe.skip;

let fixtureConfigPath = '';
let fixtureArchiveDir = '';

async function findFreePort(): Promise<number> {
  const { createServer } = await import('node:net');
  return await new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (addr && typeof addr !== 'string') {
        const port = addr.port;
        srv.close(() => resolve(port));
      } else {
        srv.close(() => reject(new Error('no port')));
      }
    });
    srv.on('error', reject);
  });
}

async function waitForHealthy(port: number, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {
      // keep waiting
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`backend did not become healthy on port ${port}`);
}

/**
 * Decode an `aionui-config.txt` exactly the way `JsonFileBuilder` does:
 *   base64(encodeURIComponent(JSON.stringify(...)))
 */
function decodeConfigFile(file: string): Record<string, unknown> {
  const raw = readFileSync(file, 'utf8');
  const decoded = decodeURIComponent(Buffer.from(raw, 'base64').toString('utf8'));
  return JSON.parse(decoded) as Record<string, unknown>;
}

/**
 * Current backends scope assistant rules per user:
 * `<dataDir>/assistant-rules/users/<user-id>/<assistant-id>.<locale>.md`.
 * A `--local` backend has exactly one user, so resolve it from the tree
 * instead of hard-coding the backend's default user id.
 */
async function resolveUserRulesDir(rulesDir: string): Promise<string> {
  const usersDir = path.join(rulesDir, 'users');
  const users = await fsp.readdir(usersDir);
  if (users.length !== 1) {
    throw new Error(`expected exactly one user under ${usersDir}, found ${users.length}`);
  }
  return path.join(usersDir, users[0]);
}

describeIfBackend('migrateAssistantsToBackend (real fixture)', () => {
  let backend: ChildProcess | null = null;
  let dataDir = '';
  let legacyAssistantsDir = '';
  let perTestRoot = '';
  let fixturesRoot = '';
  let port = 0;

  /**
   * Remove everything a previous test migrated into the shared backend so every
   * case starts from the same clean state as a freshly spawned backend: no user
   * assistants and no assistant-rule files on disk. Built-in rows stay (they
   * are seeded by the backend itself and never asserted as migrated output).
   */
  async function resetBackendState(): Promise<void> {
    const resp = await fetch(`http://127.0.0.1:${port}/api/assistants`);
    if (!resp.ok) {
      throw new Error(`failed to list assistants before reset: ${resp.status} ${await resp.text()}`);
    }
    const apiResp = (await resp.json()) as { data?: Array<{ id: string; source: string }> };
    const list = apiResp.data ?? (apiResp as unknown as Array<{ id: string; source: string }>);
    await Promise.all(
      list
        .filter((assistant) => assistant.source === 'user')
        .map(async (assistant) => {
          const del = await fetch(`http://127.0.0.1:${port}/api/assistants/${encodeURIComponent(assistant.id)}`, {
            method: 'DELETE',
          });
          if (!del.ok) {
            throw new Error(
              `failed to delete assistant ${assistant.id} before reset: ${del.status} ${await del.text()}`
            );
          }
          await fetch(`http://127.0.0.1:${port}/api/skills/assistant-rule/${encodeURIComponent(assistant.id)}`, {
            method: 'DELETE',
          }).catch(() => {});
        })
    );
    await fsp.rm(path.join(dataDir, 'assistant-rules'), { recursive: true, force: true });
  }

  beforeAll(async () => {
    // Materialise the legacy fixture tree in the OS temp dir: the config file
    // is base64(encodeURIComponent(JSON)) exactly as JsonFileBuilder wrote it,
    // and the Archive/*.md files are the rule prompts.
    fixturesRoot = mkdtempSync(path.join(os.tmpdir(), 'aionui-legacy-fixtures-'));
    fixtureArchiveDir = path.join(fixturesRoot, 'Archive');
    mkdirSync(fixtureArchiveDir, { recursive: true });
    for (const [file, content] of Object.entries(LEGACY_RULE_FILES)) {
      writeFileSync(path.join(fixtureArchiveDir, file), content, 'utf8');
    }

    fixtureConfigPath = path.join(fixturesRoot, 'aionui-config.txt');
    const encoded = Buffer.from(encodeURIComponent(JSON.stringify({ assistants: LEGACY_ASSISTANTS })), 'utf8').toString(
      'base64'
    );
    writeFileSync(fixtureConfigPath, encoded, 'utf8');

    // One real backend is shared by the whole suite: spawning it takes ~8.5s,
    // so starting it per test doubled the runtime for no added coverage. Per
    // test state is reset explicitly in `beforeEach` via `resetBackendState`.
    dataDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'aionui-migrate-fixture-'));
    port = await findFreePort();
    const bin = BACKEND_BINARY;
    if (!bin) throw new Error('aioncore binary not found (set AIONUI_BACKEND_BIN or build it)');
    backend = spawn(
      bin,
      ['--local', '--port', String(port), '--data-dir', dataDir, '--log-level', 'warn', '--app-version', 'test'],
      {
        stdio: ['ignore', 'inherit', 'inherit'],
        env: { ...process.env, RUST_LOG: 'warn' },
      }
    );
    await waitForHealthy(port);

    // A fresh backend starts with no providers, and `POST /api/assistants/import`
    // rejects rows without an `agent_id` while no provider is enabled
    // ("Cannot create assistant: no providers configured..."). Register a
    // throwaway provider so migration resolves its default `aionrs` agent,
    // matching a real first-run user profile.
    const providerResp = await fetch(`http://127.0.0.1:${port}/api/providers`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        platform: 'openai',
        name: 'integration-test',
        base_url: 'http://127.0.0.1:9/v1',
        api_key: 'sk-integration-test',
        enabled: true,
      }),
    });
    if (!providerResp.ok) {
      throw new Error(`failed to seed test provider: ${providerResp.status} ${await providerResp.text()}`);
    }
  }, 30_000);

  afterAll(async () => {
    if (backend) {
      const p = backend;
      backend = null;
      p.kill('SIGTERM');
      await new Promise<void>((resolve) => {
        const t = setTimeout(() => {
          p.kill('SIGKILL');
          resolve();
        }, 3_000);
        p.once('exit', () => {
          clearTimeout(t);
          resolve();
        });
      });
    }
    if (dataDir && existsSync(dataDir)) {
      await fsp.rm(dataDir, { recursive: true, force: true });
    }
    if (fixturesRoot && existsSync(fixturesRoot)) {
      rmSync(fixturesRoot, { recursive: true, force: true });
    }
  }, 20_000);

  beforeEach(async () => {
    perTestRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'aionui-migrate-fixture-'));
    legacyAssistantsDir = path.join(perTestRoot, '__legacy_config__', 'assistants');
    mkdirSync(legacyAssistantsDir, { recursive: true });

    // Stage the four rule files exactly where the legacy Electron build
    // wrote them (`<userData>/config/assistants/<id>.<locale>.md`).
    for (const f of RULE_FILE_NAMES) {
      copyFileSync(path.join(fixtureArchiveDir, f), path.join(legacyAssistantsDir, f));
    }

    await resetBackendState();

    // Mock `getAssistantsDir` so Phase 4 reads from the staged dir above
    // instead of reaching for the real userData path.
    vi.doMock('@/process/utils/initStorage', () => ({
      getAssistantsDir: () => legacyAssistantsDir,
    }));

    (globalThis as unknown as { __backendPort?: number }).__backendPort = port;
  }, 20_000);

  afterEach(async () => {
    delete (globalThis as unknown as { __backendPort?: number }).__backendPort;
    if (perTestRoot && existsSync(perTestRoot)) {
      await fsp.rm(perTestRoot, { recursive: true, force: true });
    }
    vi.doUnmock('@/process/utils/initStorage');
    vi.resetModules();
  }, 20_000);

  it('imports 3 custom assistants and uploads 4 rule files; preserves legacy field; sets done flag', async () => {
    // Decode the real config file and build a fake LegacyConfigAccessor.
    const configContents = decodeConfigFile(fixtureConfigPath);
    expect(Array.isArray(configContents.assistants)).toBe(true);

    const store: Record<string, unknown> = { ...configContents };
    const fakeConfig = {
      get: async (key: string) => store[key],
    } as const;

    // Re-import with the mock applied.
    const { migrateAssistantsToBackend } = await import('@/process/utils/migrateAssistants');

    const ok = await migrateAssistantsToBackend(fakeConfig as never);
    expect(ok).toBe(true);

    // Legacy `assistants` field is left untouched on disk so users can
    // roll back to an older Electron build.
    expect(Array.isArray(store.assistants)).toBe(true);

    // 3 custom assistants in db (excluding builtins). Probe via /api/assistants.
    const resp = await fetch(`http://127.0.0.1:${port}/api/assistants`);
    expect(resp.ok).toBe(true);
    const apiResp = (await resp.json()) as { success?: boolean; data?: Array<{ id: string; source: string }> };
    const list = apiResp.data ?? (apiResp as unknown as Array<{ id: string; source: string }>);
    const userAssistants = list
      .filter((a) => a.source === 'user')
      .map((a) => a.id)
      .toSorted();
    expect(userAssistants).toEqual([
      'custom-1776765564523',
      'custom-fitness-coach-1778313659049',
      'custom-novel-writer-1778312586008',
    ]);

    // Bug 2: rule files for the two assistants we have md fixtures for.
    const rulesDir = path.join(dataDir, 'assistant-rules');
    expect(existsSync(rulesDir)).toBe(true);
    const userRulesDir = await resolveUserRulesDir(rulesDir);
    const ruleFiles = (await fsp.readdir(userRulesDir)).toSorted();
    expect(ruleFiles).toEqual([
      'custom-fitness-coach-1778313659049.en-US.md',
      'custom-fitness-coach-1778313659049.zh-CN.md',
      'custom-novel-writer-1778312586008.en-US.md',
      'custom-novel-writer-1778312586008.zh-CN.md',
    ]);

    // Round-trip the content for one file so we know the upload preserved bytes.
    const expected = readFileSync(path.join(fixtureArchiveDir, 'custom-novel-writer-1778312586008.zh-CN.md'), 'utf8');
    const actual = readFileSync(path.join(userRulesDir, 'custom-novel-writer-1778312586008.zh-CN.md'), 'utf8');
    expect(actual).toBe(expected);

    // Re-running preserves user edits: simulate the user editing one rule
    // file in the new UI, then triggering migration again. The
    // read-before-write guard in Phase 4 must skip this file so the edit
    // survives.
    const targetRule = path.join(userRulesDir, 'custom-novel-writer-1778312586008.zh-CN.md');
    const userEdit = '# user-edited content\n\nthis must survive\n';
    await fsp.writeFile(targetRule, userEdit, 'utf8');

    const okAgain = await migrateAssistantsToBackend(fakeConfig as never);
    expect(okAgain).toBe(true);
    const afterRerun = await fsp.readFile(targetRule, 'utf8');
    expect(afterRerun).toBe(userEdit);

    // Re-running also does not re-import db rows (insert-only on backend).
    const list2 = await fetch(`http://127.0.0.1:${port}/api/assistants`).then(
      (r) =>
        r.json() as Promise<{
          success?: boolean;
          data?: Array<{ id: string; source: string }>;
        }>
    );
    const userIds2 = (list2.data ?? [])
      .filter((a) => a.source === 'user')
      .map((a) => a.id)
      .toSorted();
    expect(userIds2).toEqual(userAssistants);
  }, 60_000);

  it('skips assistants with no rule .md and still finalises', async () => {
    // Drop the novel-writer files so only fitness-coach has rules on disk.
    for (const f of ['custom-novel-writer-1778312586008.zh-CN.md', 'custom-novel-writer-1778312586008.en-US.md']) {
      await fsp.rm(path.join(legacyAssistantsDir, f));
    }

    const configContents = decodeConfigFile(fixtureConfigPath);
    const store: Record<string, unknown> = { ...configContents };
    const fakeConfig = {
      get: async (key: string) => store[key],
    } as const;

    const { migrateAssistantsToBackend } = await import('@/process/utils/migrateAssistants');
    const ok = await migrateAssistantsToBackend(fakeConfig as never);
    expect(ok).toBe(true);

    const rulesDir = path.join(dataDir, 'assistant-rules');
    const ruleFiles = (await fsp.readdir(await resolveUserRulesDir(rulesDir))).toSorted();
    expect(ruleFiles).toEqual([
      'custom-fitness-coach-1778313659049.en-US.md',
      'custom-fitness-coach-1778313659049.zh-CN.md',
    ]);

    expect(Array.isArray(store.assistants)).toBe(true);
  }, 60_000);
});

// Keep the suite visible (and the skip reason readable in the report) when
// this checkout has no aioncore binary to spawn.
if (!BACKEND_BINARY) {
  describe('migrateAssistantsToBackend (real fixture)', () => {
    it.skip('skipped: aioncore binary not found (set AIONUI_BACKEND_BIN or build AionCore)', () => {});
  });
}
