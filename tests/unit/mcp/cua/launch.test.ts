import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildDshChildEnv,
  buildKillTreePlan,
  collectDshLookupSpecs,
  compareSemver,
  isCuaPlatformSupported,
  isDshVersionSupported,
  resolveShimBinJs,
} from '../../../../packages/desktop/src/process/resources/builtinMcp/cua/launch';

describe('CUA platform gate', () => {
  it('accepts Windows 11 x64 and macOS only', () => {
    expect(isCuaPlatformSupported('win32', 'x64')).toBe(true);
    expect(isCuaPlatformSupported('darwin', 'arm64')).toBe(true);
    expect(isCuaPlatformSupported('darwin', 'x64')).toBe(true);
    expect(isCuaPlatformSupported('win32', 'arm64')).toBe(false);
    expect(isCuaPlatformSupported('linux', 'x64')).toBe(false);
  });
});

describe('dsh version gate', () => {
  it('accepts 0.3.0-rc.2 and newer, rejects older or unparseable versions', () => {
    expect(isDshVersionSupported('0.3.0-rc.2')).toBe(true);
    expect(isDshVersionSupported('0.3.0')).toBe(true);
    expect(isDshVersionSupported('0.3.1')).toBe(true);
    expect(isDshVersionSupported('0.4.0-alpha.1')).toBe(true);
    expect(isDshVersionSupported('0.3.0-rc.1')).toBe(false);
    expect(isDshVersionSupported('0.3.0-rc.10')).toBe(true);
    expect(isDshVersionSupported('0.2.9')).toBe(false);
    expect(isDshVersionSupported('not-a-version')).toBe(false);
  });

  it('orders prerelease identifiers numerically then lexically', () => {
    expect(compareSemver('0.3.0-beta.2', '0.3.0-beta.10')).toBe(-1);
    expect(compareSemver('0.3.0-rc.2', '0.3.0-rc.2')).toBe(0);
    expect(compareSemver('0.3.0-rc.2', '0.3.0')).toBe(-1);
    expect(compareSemver('0.3.0-rc.2', '0.3.0-alpha.1')).toBe(1);
    expect(compareSemver('v0.3.0', '0.3.0')).toBe(0);
    expect(compareSemver('bad', '0.3.0')).toBeUndefined();
  });
});

describe('npm shim parsing', () => {
  it('extracts the bin.js target from a Windows cmd shim', () => {
    const shim =
      'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@deepseek-ai\\dsh\\lib\\bin.js" %*';
    const dir = path.resolve('C:/Users/test/.npm-global');
    expect(resolveShimBinJs(shim, dir)).toBe(path.resolve(dir, 'node_modules/@deepseek-ai/dsh/lib/bin.js'));
  });

  it('extracts the bin.js target from a POSIX shim', () => {
    const shim = 'exec node  "$basedir/node_modules/@deepseek-ai/dsh/lib/bin.js" "$@"';
    const dir = path.resolve('/usr/local/bin');
    expect(resolveShimBinJs(shim, dir)).toBe(path.resolve(dir, 'node_modules/@deepseek-ai/dsh/lib/bin.js'));
  });

  it('returns undefined when the shim has no bin.js reference', () => {
    expect(resolveShimBinJs('echo hello', '/usr/local/bin')).toBeUndefined();
  });
});

describe('dsh lookup plan', () => {
  it('orders override, bundled, then PATH entries', () => {
    const override = path.resolve('/opt/dsh/lib/bin.js');
    const bundled = path.resolve('/app/dsh/lib/bin.js');
    const specs = collectDshLookupSpecs({
      env: { AIONUI_DSH_BIN: override, PATH: '/usr/local/bin' },
      platform: 'linux',
      bundledBinJs: bundled,
    });
    expect(specs[0]).toEqual({ kind: 'script', path: override, source: 'override' });
    expect(specs[1]).toEqual({ kind: 'script', path: bundled, source: 'bundled' });
    expect(specs.some((spec) => spec.kind === 'shim' && spec.source === 'path')).toBe(true);
  });

  it('treats a .cmd override as a shim and an install directory as a script root', () => {
    const shimSpecs = collectDshLookupSpecs({ env: { AIONUI_DSH_BIN: 'C:/npm-global/dsh.cmd' }, platform: 'win32' });
    expect(shimSpecs[0]).toEqual({ kind: 'shim', path: 'C:/npm-global/dsh.cmd', source: 'override' });

    const dirSpecs = collectDshLookupSpecs({ env: { AIONUI_DSH_BIN: '/opt/dsh' }, platform: 'linux' });
    expect(dirSpecs[0]).toEqual({
      kind: 'script',
      path: path.join('/opt/dsh', 'lib', 'bin.js'),
      source: 'override',
    });
    // Extension-less POSIX shim fallback after the directory layout.
    expect(dirSpecs[1]).toEqual({ kind: 'shim', path: '/opt/dsh', source: 'override' });
  });

  it('looks for dsh.cmd on Windows PATH', () => {
    const dir = path.resolve('C:/npm-global');
    const specs = collectDshLookupSpecs({ env: { PATH: dir }, platform: 'win32' });
    expect(specs.some((spec) => spec.kind === 'shim' && spec.path === path.join(dir, 'dsh.cmd'))).toBe(true);
  });
});

describe('dsh child environment', () => {
  it('defaults DSH_CUA_CONSENT to allow and DSH_HOME to the provided data dir', () => {
    const env = buildDshChildEnv({ PATH: '/bin' }, '/data/aionui/dsh-home');
    expect(env.PATH).toBe('/bin');
    expect(env.DSH_HOME).toBe('/data/aionui/dsh-home');
    expect(env.DSH_CUA_CONSENT).toBe('allow');
  });

  it('respects explicit DSH_HOME and DSH_CUA_CONSENT', () => {
    const env = buildDshChildEnv({ DSH_HOME: '/custom', DSH_CUA_CONSENT: 'elicit' }, '/data/dsh-home');
    expect(env.DSH_HOME).toBe('/custom');
    expect(env.DSH_CUA_CONSENT).toBe('elicit');
  });
});

describe('child process tree cleanup plan', () => {
  it('uses taskkill /T /F on Windows', () => {
    expect(buildKillTreePlan('win32', 1234)).toEqual({ kind: 'taskkill', args: ['/PID', '1234', '/T', '/F'] });
  });

  it('signals the process group on Unix', () => {
    expect(buildKillTreePlan('darwin', 1234)).toEqual({ kind: 'signal', pid: -1234, signal: 'SIGKILL' });
  });
});
