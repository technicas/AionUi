import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { appendNvmBinPaths, listNvmBinPaths, supplementNvmProcessPath } from '@/process/startup/nvmPath';

const join = (...entries: string[]) => entries.join(path.delimiter);

describe('appendNvmBinPaths', () => {
  it('keeps the current PATH ahead of scanned nvm bins', () => {
    expect(appendNvmBinPaths(join('/home/me/.local/bin', '/usr/bin'), ['/nvm/v20.1.0/bin'])).toBe(
      join('/home/me/.local/bin', '/usr/bin', '/nvm/v20.1.0/bin')
    );
  });

  it('skips nvm bins that are already on PATH by exact entry', () => {
    const currentPath = join('/nvm/v24.0.0/bin', '/usr/bin');

    expect(appendNvmBinPaths(currentPath, ['/nvm/v24.0.0/bin'])).toBe(currentPath);
    expect(appendNvmBinPaths(currentPath, ['/nvm/v24.0.0/bin', '/nvm/v20.1.0/bin'])).toBe(
      join('/nvm/v24.0.0/bin', '/usr/bin', '/nvm/v20.1.0/bin')
    );
  });

  it('does not add an empty entry when PATH is empty', () => {
    expect(appendNvmBinPaths('', ['/nvm/v20.1.0/bin'])).toBe('/nvm/v20.1.0/bin');
    expect(appendNvmBinPaths('', ['/nvm/v24.11.0/bin', '/nvm/v20.1.0/bin'])).toBe(
      join('/nvm/v24.11.0/bin', '/nvm/v20.1.0/bin')
    );
  });

  it('treats a sibling prefix like bin-extra as a different entry', () => {
    const currentPath = join('/nvm/v24.0.0/bin-extra', '/usr/bin');

    expect(appendNvmBinPaths(currentPath, ['/nvm/v24.0.0/bin'])).toBe(
      join('/nvm/v24.0.0/bin-extra', '/usr/bin', '/nvm/v24.0.0/bin')
    );
  });

  it('treats trailing-slash and symlink-like spellings as distinct entries', () => {
    const currentPath = join('/nvm/v20.0.0/bin/', '/opt/current-node/bin');

    expect(appendNvmBinPaths(currentPath, ['/nvm/v20.0.0/bin'])).toBe(
      join('/nvm/v20.0.0/bin/', '/opt/current-node/bin', '/nvm/v20.0.0/bin')
    );
  });

  it('filters empty existing segments while appending', () => {
    expect(appendNvmBinPaths(join('', '/usr/bin', ''), ['/nvm/v20.1.0/bin'])).toBe(
      join('/usr/bin', '/nvm/v20.1.0/bin')
    );
  });
});

describe('supplementNvmProcessPath', () => {
  const withTempRoot = (fn: (root: string) => void) => {
    const root = mkdtempSync(path.join(tmpdir(), 'aionui-nvm-path-'));
    try {
      fn(root);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };

  it('appends installed nvm versions after PATH, newest first', () => {
    withTempRoot((root) => {
      const versionsDir = path.join(root, 'versions', 'node');
      const binOf = (version: string) => path.join(versionsDir, version, 'bin');

      for (const version of ['v9.11.2', 'v20.1.0', 'v24.11.0']) {
        mkdirSync(binOf(version), { recursive: true });
      }
      mkdirSync(path.join(versionsDir, 'v18.0.0'), { recursive: true });

      const env: NodeJS.ProcessEnv = { NVM_DIR: root, PATH: join('/usr/local/bin', binOf('v20.1.0'), '/usr/bin') };

      expect(supplementNvmProcessPath(env)).toBe(
        join('/usr/local/bin', binOf('v20.1.0'), '/usr/bin', binOf('v24.11.0'), binOf('v9.11.2'))
      );
      expect(env.PATH).toBe(supplementNvmProcessPath(env));
    });
  });

  it('leaves PATH unchanged when nvm is not installed', () => {
    withTempRoot((root) => {
      const env: NodeJS.ProcessEnv = { NVM_DIR: root, PATH: '/usr/bin' };

      expect(supplementNvmProcessPath(env)).toBe('/usr/bin');
    });
  });

  it('orders versions numerically so v20 comes before v9', () => {
    withTempRoot((root) => {
      const versionsDir = path.join(root, 'versions', 'node');
      for (const version of ['v9.11.2', 'v20.1.0']) {
        mkdirSync(path.join(versionsDir, version, 'bin'), { recursive: true });
      }

      expect(listNvmBinPaths(root)).toEqual([
        path.join(versionsDir, 'v20.1.0', 'bin'),
        path.join(versionsDir, 'v9.11.2', 'bin'),
      ]);
    });
  });

  it('uses NVM_DIR instead of HOME/.nvm and falls back to HOME when NVM_DIR is unset', () => {
    withTempRoot((home) => {
      const homeNvm = path.join(home, '.nvm');
      const homeBin = path.join(homeNvm, 'versions', 'node', 'v11.0.0', 'bin');
      mkdirSync(homeBin, { recursive: true });

      const customRoot = mkdtempSync(path.join(tmpdir(), 'aionui-nvm-custom-'));
      try {
        const customBin = path.join(customRoot, 'versions', 'node', 'v24.1.0', 'bin');
        mkdirSync(customBin, { recursive: true });

        expect(listNvmBinPaths(homeNvm)).toEqual([homeBin]);

        const withOverride: NodeJS.ProcessEnv = { HOME: home, NVM_DIR: customRoot, PATH: '/usr/bin' };
        expect(supplementNvmProcessPath(withOverride)).toBe(join('/usr/bin', customBin));

        const withHome: NodeJS.ProcessEnv = { HOME: home, PATH: '/usr/bin' };
        expect(supplementNvmProcessPath(withHome)).toBe(join('/usr/bin', homeBin));
      } finally {
        rmSync(customRoot, { recursive: true, force: true });
      }
    });
  });

  it('does not add an empty entry when PATH is unset', () => {
    withTempRoot((root) => {
      const bin = path.join(root, 'versions', 'node', 'v20.1.0', 'bin');
      mkdirSync(bin, { recursive: true });

      const env: NodeJS.ProcessEnv = { NVM_DIR: root };
      expect(supplementNvmProcessPath(env)).toBe(bin);
      expect(env.PATH?.startsWith(path.delimiter)).toBe(false);
    });
  });
});
