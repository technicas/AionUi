/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-064: config storage must write atomically and must never overwrite a
 * corrupted on-disk file with in-memory defaults.
 */

import fsSync from 'fs';
import { rename as realRename } from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.AIONUI_TEST_STORAGE_ROOT = fsSync.mkdtempSync(path.join(os.tmpdir(), 'aionui-bug064-'));

vi.mock('@/process/utils/utils', () => ({
  copyDirectoryRecursively: vi.fn(),
  ensureDirectory: vi.fn(),
  getConfigPath: () => process.env.AIONUI_TEST_STORAGE_ROOT as string,
  getDataPath: () => path.join(process.env.AIONUI_TEST_STORAGE_ROOT as string, 'data'),
  getTempPath: () => path.join(process.env.AIONUI_TEST_STORAGE_ROOT as string, 'temp'),
  hasElectronAppPath: () => false,
  verifyDirectoryFiles: vi.fn(),
}));

vi.mock('@/common/adapter/ipcBridge', () => ({
  application: { systemInfo: { provider: vi.fn() } },
}));

vi.mock('@process/services/database/runLegacyDatabaseMigrations', () => ({
  runLegacyDatabaseMigrations: vi.fn(async () => ({
    skipped: true,
    migrated: false,
    fromVersion: 0,
    toVersion: 0,
    handoffRepair: { repairedColumns: [] },
  })),
}));

type TestConfig = {
  language?: string;
  model?: { provider: string; apiKey: string };
  'mcp.config'?: Array<{ name: string }>;
  'window.bounds'?: { width: number; height: number };
};

type InitStorageModule = typeof import('@process/utils/initStorage');

let JsonFileBuilder: InitStorageModule['JsonFileBuilder'];
let WriteFile: InitStorageModule['WriteFile'];

const encodeRaw = (decoded: string) => Buffer.from(encodeURIComponent(decoded), 'utf8').toString('base64');
const encode = (data: unknown) => encodeRaw(JSON.stringify(data));
const decode = (raw: string) => decodeURIComponent(Buffer.from(raw, 'base64').toString('utf8'));

const makeDir = () => fsSync.mkdtempSync(path.join(process.env.AIONUI_TEST_STORAGE_ROOT as string, 'case-'));
const listNames = (dir: string) => fsSync.readdirSync(dir).sort();
const corruptBackups = (dir: string, name: string) =>
  listNames(dir).filter((entry) => entry.startsWith(`${name}.corrupt-`));

beforeAll(async () => {
  const mod = await import('@process/utils/initStorage');
  JsonFileBuilder = mod.JsonFileBuilder;
  WriteFile = mod.WriteFile;
});

afterAll(() => {
  fsSync.rmSync(process.env.AIONUI_TEST_STORAGE_ROOT as string, { recursive: true, force: true });
  delete process.env.AIONUI_TEST_STORAGE_ROOT;
});

describe('WriteFile — atomic replacement', () => {
  it('writes the file and leaves no temp files behind', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');

    await WriteFile(file, 'payload');

    expect(listNames(dir)).toEqual(['aionui-config.txt']);
    expect(fsSync.readFileSync(file, 'utf8')).toBe('payload');
  });

  it('keeps the previous file intact and cleans up the temp file when rename fails', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');
    fsSync.writeFileSync(file, 'OLD-CONTENT');

    const failingRename = vi.fn(async () => {
      throw Object.assign(new Error('rename failed'), { code: 'EXDEV' });
    });

    await expect(WriteFile(file, 'NEW-CONTENT', { rename: failingRename })).rejects.toThrow('rename failed');

    expect(failingRename).toHaveBeenCalledTimes(1);
    expect(fsSync.readFileSync(file, 'utf8')).toBe('OLD-CONTENT');
    expect(listNames(dir)).toEqual(['aionui-config.txt']);
  });

  it('retries transient rename errors (Windows EPERM/EACCES/EBUSY) and succeeds', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');
    fsSync.writeFileSync(file, 'OLD-CONTENT');

    let attempts = 0;
    const flakyRename = vi.fn(async (from: string, to: string) => {
      attempts += 1;
      if (attempts < 3) {
        const code = attempts === 1 ? 'EPERM' : 'EBUSY';
        throw Object.assign(new Error(`transient ${code}`), { code });
      }
      await realRename(from, to);
    });

    await WriteFile(file, 'NEW-CONTENT', { rename: flakyRename });

    expect(attempts).toBe(3);
    expect(fsSync.readFileSync(file, 'utf8')).toBe('NEW-CONTENT');
    expect(listNames(dir)).toEqual(['aionui-config.txt']);
  });
});

describe('JsonFileBuilder — corrupted on-disk file', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('backs up a corrupted file and refuses to overwrite it on set/clear/update', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');
    const corruptContent = '!!!not-valid-storage-content!!!';
    fsSync.writeFileSync(file, corruptContent);

    const store = JsonFileBuilder<TestConfig>(file);
    expect(store.getSync('language')).toBeUndefined();
    expect(await store.get('language')).toBeUndefined();

    // Original bytes untouched, timestamped backup created with identical content.
    expect(fsSync.readFileSync(file, 'utf8')).toBe(corruptContent);
    const backups = corruptBackups(dir, 'aionui-config.txt');
    expect(backups).toHaveLength(1);
    expect(fsSync.readFileSync(path.join(dir, backups[0]), 'utf8')).toBe(corruptContent);
    expect(errorSpy.mock.calls.some((args) => String(args[0]).includes('[Storage] Corrupted storage file'))).toBe(true);

    // Subsequent writes are no-ops on disk and log an error.
    await store.set('language', 'zh-CN');
    await store.clear();
    await store.update('language', async () => 'en');

    expect(fsSync.readFileSync(file, 'utf8')).toBe(corruptContent);
    expect(listNames(dir).filter((name) => name.endsWith('.tmp'))).toEqual([]);
    expect(errorSpy.mock.calls.some((args) => String(args[0]).includes('[Storage] Refusing to persist'))).toBe(true);
  });

  it.each([
    ['empty file', '', 'file is empty'],
    ['whitespace-only file', '   \n\t ', 'file is empty'],
    ['undecodable content', '!!!not-base64!!!', 'decode failed'],
    ['decoded content is empty', encodeRaw('   '), 'decoded content is empty'],
    ['invalid JSON', encodeRaw('{"language":'), 'JSON parse failed'],
    ['non-object JSON root', encodeRaw('"just-a-string"'), 'JSON root is not an object'],
  ])('treats %s as corrupted, keeps a backup and does not overwrite', (_label, content, reason) => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-env');
    fsSync.writeFileSync(file, content);

    const store = JsonFileBuilder<TestConfig>(file);
    expect(store.getSync('language')).toBeUndefined();

    expect(fsSync.readFileSync(file, 'utf8')).toBe(content);
    const backups = corruptBackups(dir, 'aionui-env');
    expect(backups).toHaveLength(1);
    expect(fsSync.readFileSync(path.join(dir, backups[0]), 'utf8')).toBe(content);
    expect(
      errorSpy.mock.calls.some(
        (args) => String(args[0]).includes('[Storage] Corrupted storage file') && String(args[0]).includes(reason)
      )
    ).toBe(true);
  });

  it('uses a unique backup name when the timestamped backup already exists', () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');
    fsSync.writeFileSync(file, 'corrupt');
    const timestamp = 1700000000000;
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(timestamp);
    fsSync.writeFileSync(`${file}.corrupt-${timestamp}`, 'older-backup');
    try {
      const store = JsonFileBuilder<TestConfig>(file);
      expect(store.getSync('language')).toBeUndefined();
      expect(fsSync.readFileSync(`${file}.corrupt-${timestamp}-1`, 'utf8')).toBe('corrupt');
      expect(fsSync.readFileSync(`${file}.corrupt-${timestamp}`, 'utf8')).toBe('older-backup');
    } finally {
      nowSpy.mockRestore();
    }
  });
});

describe('JsonFileBuilder — missing file and regressions', () => {
  it('does not create the file on read and initializes it on first write', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');
    const store = JsonFileBuilder<TestConfig>(file);

    expect(store.getSync('language')).toBeUndefined();
    expect(await store.get('language')).toBeUndefined();
    expect(fsSync.existsSync(file)).toBe(false);
    expect(listNames(dir)).toEqual([]);

    await store.set('language', 'en-US');

    expect(fsSync.existsSync(file)).toBe(true);
    expect(listNames(dir)).toEqual(['aionui-config.txt']);
    expect(JSON.parse(decode(fsSync.readFileSync(file, 'utf8')))).toEqual({ language: 'en-US' });

    const reloaded = JsonFileBuilder<TestConfig>(file);
    expect(reloaded.getSync('language')).toBe('en-US');
    expect(await reloaded.get('language')).toBe('en-US');
  });

  it('reads existing valid config and persists set/remove/clear/update', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-config.txt');
    fsSync.writeFileSync(
      file,
      encode({ language: 'ja', model: { provider: 'openai', apiKey: 'k' }, 'mcp.config': [{ name: 'custom' }] })
    );

    const store = JsonFileBuilder<TestConfig>(file);
    expect(store.getSync('model')).toEqual({ provider: 'openai', apiKey: 'k' });
    expect(await store.get('mcp.config')).toEqual([{ name: 'custom' }]);

    await store.set('window.bounds', { width: 800, height: 600 });
    await store.remove('model');
    let reloaded = JsonFileBuilder<TestConfig>(file);
    expect(reloaded.getSync('window.bounds')).toEqual({ width: 800, height: 600 });
    expect(reloaded.getSync('model')).toBeUndefined();
    expect(reloaded.getSync('language')).toBe('ja');

    await store.update('window.bounds', async (value) => ({ width: (value?.width ?? 0) + 1, height: 600 }));
    reloaded = JsonFileBuilder<TestConfig>(file);
    expect(reloaded.getSync('window.bounds')?.width).toBe(801);

    await store.setJson({ language: 'de' });
    expect(JsonFileBuilder<TestConfig>(file).getSync('language')).toBe('de');

    await store.clear();
    expect(JSON.parse(decode(fsSync.readFileSync(file, 'utf8')))).toEqual({});
  });

  it('still supports array stores (chat history) and leaves empty JSON objects intact', async () => {
    const dir = makeDir();
    const arrayFile = path.join(dir, 'aionui-chat-history.txt');
    fsSync.writeFileSync(arrayFile, encode([]));
    const arrayStore = JsonFileBuilder<string[]>(arrayFile);
    expect(await arrayStore.toJson()).toEqual([]);
    expect(corruptBackups(dir, 'aionui-chat-history.txt')).toEqual([]);
    await arrayStore.setJson(['a', 'b']);
    expect(JSON.parse(decode(fsSync.readFileSync(arrayFile, 'utf8')))).toEqual(['a', 'b']);
    expect(await JsonFileBuilder<string[]>(arrayFile).toJson()).toEqual(['a', 'b']);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const chatFile = path.join(dir, 'aionui-chat.txt');
      fsSync.writeFileSync(chatFile, encode({}));
      const chatStore = JsonFileBuilder<Record<string, unknown>>(chatFile);
      expect(chatStore.getSync('missing')).toBeUndefined();
      expect(warnSpy.mock.calls.some((args) => String(args[0]).includes('Chat history file appears to be empty'))).toBe(
        true
      );
      expect(corruptBackups(dir, 'aionui-chat.txt')).toEqual([]);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('backup() moves the file to the requested destination', async () => {
    const dir = makeDir();
    const file = path.join(dir, 'aionui-chat-history.txt');
    const store = JsonFileBuilder<string[]>(file);
    await store.setJson(['msg']);
    const backupPath = path.join(dir, 'backup', 'history.txt');

    await store.backup(backupPath);

    expect(fsSync.existsSync(file)).toBe(false);
    expect(fsSync.readFileSync(backupPath, 'utf8')).toBe(encode(['msg']));
  });
});
