/**
 * Pure launch planning for the built-in CUA MCP wrapper.
 *
 * No filesystem access here: locating files, spawning and signal handling live
 * in `detect.ts` / `cuaEntry.ts`, so the platform gate, version gate, shim
 * parsing, environment defaults and process-tree cleanup plan are unit-testable
 * on any host.
 */

import path from 'node:path';
import { CUA_DSH_MIN_VERSION } from '../../../../common/config/constants';

export const CUA_INSTALL_COMMAND = `npm install -g @deepseek-ai/dsh@${CUA_DSH_MIN_VERSION}`;

/** Windows 11 x64 and macOS 14+ only; dsh itself enforces the macOS version. */
export function isCuaPlatformSupported(platform: string, arch: string): boolean {
  if (platform === 'win32') return arch === 'x64';
  if (platform === 'darwin') return true;
  return false;
}

type ParsedSemver = {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
};

export function parseSemver(version: string): ParsedSemver | undefined {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(version.trim());
  if (!match) return undefined;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

function comparePrerelease(left: string[], right: string[]): number {
  if (left.length === 0 && right.length === 0) return 0;
  // A release has higher precedence than any prerelease of the same version.
  if (left.length === 0) return 1;
  if (right.length === 0) return -1;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const a = left[i];
    const b = right[i];
    if (a === undefined) return -1;
    if (b === undefined) return 1;
    const aNumeric = /^\d+$/.test(a);
    const bNumeric = /^\d+$/.test(b);
    if (aNumeric && bNumeric) {
      const diff = Number(a) - Number(b);
      if (diff !== 0) return diff > 0 ? 1 : -1;
      continue;
    }
    if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
    if (a !== b) return a > b ? 1 : -1;
  }
  return 0;
}

/** Returns -1, 0 or 1; `undefined` when either version is not parseable. */
export function compareSemver(left: string, right: string): number | undefined {
  const a = parseSemver(left);
  const b = parseSemver(right);
  if (!a || !b) return undefined;
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
  return comparePrerelease(a.prerelease, b.prerelease);
}

export function isDshVersionSupported(version: string, minVersion: string = CUA_DSH_MIN_VERSION): boolean {
  const comparison = compareSemver(version, minVersion);
  return comparison !== undefined && comparison >= 0;
}

/**
 * Extract the `lib/bin.js` target from an npm bin shim (`.cmd` or POSIX shell
 * script). Handles `%~dp0`, `%dp0%`, `$basedir` and literal paths.
 */
export function resolveShimBinJs(content: string, shimDir: string): string | undefined {
  const match = /([^\s"'<>]*bin\.js)/i.exec(content);
  if (!match) return undefined;
  let ref = match[1].replace(/\\/g, '/');
  const prefixes = [/^%~dp0\//i, /^%dp0%\//i, /^\$basedir\//i, /^\$\{basedir\}\//i];
  for (const prefix of prefixes) {
    if (prefix.test(ref)) {
      ref = ref.replace(prefix, '');
      break;
    }
  }
  return path.resolve(shimDir, ref);
}

/** How the located dsh is launched. */
export type DshLaunchKind = 'node' | 'desktop-shim';

const DESKTOP_SHIM_PATH_HINT = /deepseek harness[\\/]+resources[\\/]+runtime[\\/]+cli[\\/]+bin(?:[\\/]|$)/i;
const DESKTOP_SHIM_CONTENT_HINTS = [/dsh[-_]?desktop[-_]?host/i, /app\.asar/i, /\bcli\.js\b/i];

/**
 * The desktop DeepSeek Harness ships a `dsh.cmd` shim that runs its bundled
 * Electron binary with `ELECTRON_RUN_AS_NODE=1` against `cli.js` inside
 * `app.asar` instead of an npm `lib/bin.js`. Recognize it by its install path
 * or its shim contents so the launcher can invoke it through cmd.exe.
 */
export function isDesktopDshShim(content: string | undefined, shimPath: string): boolean {
  if (DESKTOP_SHIM_PATH_HINT.test(shimPath)) return true;
  if (!content) return false;
  return DESKTOP_SHIM_CONTENT_HINTS.some((pattern) => pattern.test(content));
}

function formatCmdArgument(arg: string): string {
  if (!/[\s"]/.test(arg)) return arg;
  return `"${arg.replace(/"/g, '""')}"`;
}

export type DesktopShimCommand = {
  command: string;
  args: string[];
  windowsVerbatimArguments: boolean;
};

/**
 * Run a Windows `.cmd` shim through cmd.exe. `/s` makes cmd strip the outer
 * quote pair of the `/c` string, leaving `"<shim path>" <args>` so paths with
 * spaces (e.g. `DeepSeek Harness`) are quoted exactly once.
 */
export function buildDesktopShimCommand(
  shimPath: string,
  extraArgs: readonly string[],
  options?: { comspec?: string }
): DesktopShimCommand {
  const command = options?.comspec?.trim() || 'cmd.exe';
  const commandLine = [`"${shimPath}"`, ...extraArgs.map(formatCmdArgument)].join(' ');
  return {
    command,
    args: ['/d', '/s', '/c', `"${commandLine}"`],
    windowsVerbatimArguments: true,
  };
}

const CUA_PROFILE_ARGS = ['--profile', 'cua-mcp'] as const;

export type DshSpawnPlan = DesktopShimCommand & {
  /** Extra env required by the launch target (desktop shim runs Electron's exe as node). */
  extraEnv: Record<string, string>;
};

export function buildDshSpawnPlan(
  located: { binJs: string; launchKind: DshLaunchKind },
  options: { nodeExecPath: string; platform: string; comspec?: string }
): DshSpawnPlan {
  if (located.launchKind === 'desktop-shim') {
    return {
      ...buildDesktopShimCommand(located.binJs, CUA_PROFILE_ARGS, { comspec: options.comspec }),
      extraEnv: { ELECTRON_RUN_AS_NODE: '1' },
    };
  }
  return {
    command: options.nodeExecPath,
    args: [located.binJs, ...CUA_PROFILE_ARGS],
    windowsVerbatimArguments: false,
    extraEnv: {},
  };
}

const SEMVER_IN_TEXT_PATTERN = /\bv?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)\b/;

/** Extract the first semver token from `<shim> --version` output. */
export function parseDshVersionOutput(output: string | undefined): string | undefined {
  if (!output) return undefined;
  const match = SEMVER_IN_TEXT_PATTERN.exec(output);
  return match ? match[1] : undefined;
}

export type DshLookupSource = 'override' | 'bundled' | 'path';

export type DshLookupSpec =
  | { kind: 'script'; path: string; source: DshLookupSource }
  | { kind: 'shim'; path: string; source: DshLookupSource };

export type DshLookupOptions = {
  env: Record<string, string | undefined>;
  platform: string;
  bundledBinJs?: string;
};

function getEnvValue(env: Record<string, string | undefined>, name: string): string | undefined {
  if (env[name] !== undefined) return env[name];
  if (name === 'PATH') return env.Path ?? env.path;
  return undefined;
}

const SHIM_EXTENSIONS = ['.cmd', '.bat', '.ps1'];

/**
 * Candidate `dsh` locations in priority order:
 * `AIONUI_DSH_BIN` override → bundled directory → PATH (shims and npm global
 * layouts).
 */
export function collectDshLookupSpecs(options: DshLookupOptions): DshLookupSpec[] {
  const specs: DshLookupSpec[] = [];
  const override = getEnvValue(options.env, 'AIONUI_DSH_BIN')?.trim();
  if (override) {
    const lower = override.toLowerCase();
    if (lower.endsWith('.js') || lower.endsWith('.cjs') || lower.endsWith('.mjs')) {
      specs.push({ kind: 'script', path: override, source: 'override' });
    } else if (SHIM_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
      specs.push({ kind: 'shim', path: override, source: 'override' });
    } else {
      // An install directory (`.../dsh` → `lib/bin.js`) or an extension-less
      // POSIX shim (`/usr/local/bin/dsh`); try the directory layout first.
      specs.push({ kind: 'script', path: path.join(override, 'lib', 'bin.js'), source: 'override' });
      specs.push({ kind: 'shim', path: override, source: 'override' });
    }
  }
  if (options.bundledBinJs) {
    specs.push({ kind: 'script', path: options.bundledBinJs, source: 'bundled' });
  }
  const rawPath = getEnvValue(options.env, 'PATH') ?? '';
  const delimiter = options.platform === 'win32' ? ';' : ':';
  const shimNames = options.platform === 'win32' ? ['dsh.cmd', 'dsh'] : ['dsh'];
  for (const entry of rawPath.split(delimiter)) {
    const dir = entry.trim().replace(/^"|"$/g, '');
    if (!dir) continue;
    for (const name of shimNames) {
      specs.push({ kind: 'shim', path: path.join(dir, name), source: 'path' });
    }
    specs.push({
      kind: 'script',
      path: path.join(dir, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js'),
      source: 'path',
    });
    specs.push({
      kind: 'script',
      path: path.join(dir, '..', 'lib', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js'),
      source: 'path',
    });
  }
  return specs;
}

export function buildDshChildEnv(
  baseEnv: Record<string, string | undefined>,
  defaultDshHome: string
): Record<string, string | undefined> {
  const explicitHome = baseEnv.DSH_HOME?.trim();
  const explicitConsent = baseEnv.DSH_CUA_CONSENT?.trim();
  return {
    ...baseEnv,
    DSH_HOME: explicitHome || defaultDshHome,
    DSH_CUA_CONSENT: explicitConsent || 'allow',
  };
}

export type KillTreePlan =
  | { kind: 'taskkill'; args: string[] }
  | { kind: 'signal'; pid: number; signal: NodeJS.Signals };

export function buildKillTreePlan(platform: string, pid: number): KillTreePlan {
  if (platform === 'win32') {
    return { kind: 'taskkill', args: ['/PID', String(pid), '/T', '/F'] };
  }
  return { kind: 'signal', pid: -pid, signal: 'SIGKILL' };
}
