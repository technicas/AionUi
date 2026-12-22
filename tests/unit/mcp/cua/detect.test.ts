import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { detectDsh, readDshVersion } from '../../../../packages/desktop/src/process/resources/builtinMcp/cua/detect';

let tempRoot = '';

function writeFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function createDshInstall(
  root: string,
  version: string,
  options?: { withShim?: boolean }
): { binJs: string; shimPath: string } {
  const packageRoot = path.join(root, 'node_modules', '@deepseek-ai', 'dsh');
  const binJs = path.join(packageRoot, 'lib', 'bin.js');
  writeFile(binJs, '// dsh bin');
  writeFile(path.join(packageRoot, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh', version }));
  const shimPath = path.join(root, 'dsh.cmd');
  if (options?.withShim !== false) {
    writeFile(
      shimPath,
      'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@deepseek-ai\\dsh\\lib\\bin.js" %*'
    );
  }
  return { binJs, shimPath };
}

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aionui-cua-detect-'));
});

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('detectDsh', () => {
  it('finds dsh through a PATH shim and reads its version', () => {
    const { binJs } = createDshInstall(tempRoot, '0.3.0-rc.2');
    const result = detectDsh({
      env: { PATH: tempRoot },
      platform: 'win32',
      arch: 'x64',
    });
    expect(result.platformSupported).toBe(true);
    expect(result.located?.binJs).toBe(binJs);
    expect(result.located?.source).toBe('path');
    expect(result.located?.version).toBe('0.3.0-rc.2');
    expect(result.versionSupported).toBe(true);
  });

  it('reports an unsupported version when the located dsh is too old', () => {
    const { binJs } = createDshInstall(tempRoot, '0.2.9');
    const result = detectDsh({ env: { AIONUI_DSH_BIN: binJs }, platform: 'win32', arch: 'x64' });
    expect(result.located?.version).toBe('0.2.9');
    expect(result.versionSupported).toBe(false);
  });

  it('accepts a directory as AIONUI_DSH_BIN', () => {
    const { binJs } = createDshInstall(tempRoot, '0.3.0');
    const packageRoot = path.dirname(path.dirname(binJs));
    const result = detectDsh({ env: { AIONUI_DSH_BIN: packageRoot }, platform: 'darwin', arch: 'arm64' });
    expect(result.located?.binJs).toBe(binJs);
    expect(result.versionSupported).toBe(true);
  });

  it('returns no location when dsh is not installed', () => {
    const result = detectDsh({ env: { PATH: tempRoot }, platform: 'win32', arch: 'x64' });
    expect(result.platformSupported).toBe(true);
    expect(result.located).toBeUndefined();
  });

  it('rejects unsupported platforms without scanning', () => {
    const result = detectDsh({ env: { PATH: tempRoot }, platform: 'linux', arch: 'x64' });
    expect(result.platformSupported).toBe(false);
    expect(result.located).toBeUndefined();
  });

  it('reads version from the package.json next to lib/bin.js', () => {
    const { binJs } = createDshInstall(tempRoot, '1.2.3');
    expect(readDshVersion(binJs)).toBe('1.2.3');
  });
});

describe('detectDsh desktop DeepSeek Harness shim (P5-1115)', () => {
  const desktopShimContent =
    '@echo off\r\nset ELECTRON_RUN_AS_NODE=1\r\n"%~dp0..\\..\\..\\..\\DeepSeek Harness.exe" --expose-internals "%~dp0..\\..\\..\\app.asar\\dsh\\node_modules\\@deepseek-ai\\dsh-desktop-host\\lib\\cli.js" %*\r\n';

  function createDesktopShim(binDir: string): string {
    const shimPath = path.join(binDir, 'dsh.cmd');
    writeFile(shimPath, desktopShimContent);
    return shimPath;
  }

  it('detects the desktop shim ahead of an npm shim on PATH and probes its version with --version', () => {
    const desktopBinDir = path.join(tempRoot, 'DeepSeek Harness', 'resources', 'runtime', 'cli', 'bin');
    const desktopShim = createDesktopShim(desktopBinDir);
    const npmRoot = path.join(tempRoot, 'npm-global');
    createDshInstall(npmRoot, '0.2.9');
    const runDesktopShim = vi.fn(() => '0.3.0-rc.4\n');

    const result = detectDsh({
      env: { PATH: [desktopBinDir, npmRoot].join(path.delimiter) },
      platform: 'win32',
      arch: 'x64',
      runDesktopShim,
    });

    expect(result.platformSupported).toBe(true);
    expect(result.located).toMatchObject({
      binJs: desktopShim,
      source: 'path',
      version: '0.3.0-rc.4',
      launchKind: 'desktop-shim',
    });
    expect(result.versionSupported).toBe(true);
    expect(runDesktopShim).toHaveBeenCalledWith(desktopShim, ['--version']);
  });

  it('accepts a desktop shim via AIONUI_DSH_BIN override', () => {
    const shimPath = createDesktopShim(path.join(tempRoot, 'bin'));
    const result = detectDsh({
      env: { AIONUI_DSH_BIN: shimPath },
      platform: 'win32',
      arch: 'x64',
      runDesktopShim: () => 'dsh 0.3.0-rc.4',
    });
    expect(result.located).toMatchObject({
      binJs: shimPath,
      source: 'override',
      version: '0.3.0-rc.4',
      launchKind: 'desktop-shim',
    });
    expect(result.versionSupported).toBe(true);
  });

  it('reports an unsupported desktop version and tolerates an unreadable probe output', () => {
    const shimPath = createDesktopShim(path.join(tempRoot, 'bin'));
    const tooOld = detectDsh({
      env: { AIONUI_DSH_BIN: shimPath },
      platform: 'win32',
      arch: 'x64',
      runDesktopShim: () => '0.2.9',
    });
    expect(tooOld.located?.version).toBe('0.2.9');
    expect(tooOld.versionSupported).toBe(false);

    const unknown = detectDsh({
      env: { AIONUI_DSH_BIN: shimPath },
      platform: 'win32',
      arch: 'x64',
      runDesktopShim: () => undefined,
    });
    expect(unknown.located?.launchKind).toBe('desktop-shim');
    expect(unknown.located?.version).toBeUndefined();
    expect(unknown.versionSupported).toBe(false);
  });

  it('keeps npm bin.js detection as launchKind=node', () => {
    const { binJs } = createDshInstall(tempRoot, '0.3.0-rc.2');
    const result = detectDsh({ env: { PATH: tempRoot }, platform: 'win32', arch: 'x64' });
    expect(result.located).toMatchObject({ binJs, launchKind: 'node', version: '0.3.0-rc.2' });
    expect(result.versionSupported).toBe(true);
  });
});
