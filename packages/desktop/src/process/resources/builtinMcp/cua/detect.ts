/**
 * Filesystem probe for a locally installed `@deepseek-ai/dsh`.
 *
 * Shared by the built-in CUA wrapper (stderr diagnostics + version gate) and
 * the main-process settings detection bridge.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDesktopShimCommand,
  collectDshLookupSpecs,
  isCuaPlatformSupported,
  isDesktopDshShim,
  isDshVersionSupported,
  parseDshVersionOutput,
  resolveShimBinJs,
  type DshLaunchKind,
  type DshLookupOptions,
  type DshLookupSource,
} from './launch';

export type LocatedDsh = {
  /** `lib/bin.js` for npm installs; the `.cmd` shim path for desktop dsh. */
  binJs: string;
  source: DshLookupSource;
  version?: string;
  launchKind: DshLaunchKind;
};

export type DshDetection = {
  platformSupported: boolean;
  located?: LocatedDsh;
  versionSupported: boolean;
};

const DESKTOP_VERSION_TIMEOUT_MS = 5000;

export type DshDetectOptions = DshLookupOptions & {
  arch: string;
  /**
   * Test seam: run the desktop shim with args (`--version`) and return its
   * combined output. Production uses cmd.exe + spawnSync with a timeout.
   */
  runDesktopShim?: (shimPath: string, args: string[]) => string | undefined;
};

function defaultRunDesktopShim(shimPath: string, args: string[]): string | undefined {
  const plan = buildDesktopShimCommand(shimPath, args, { comspec: process.env.ComSpec });
  const result = spawnSync(plan.command, plan.args, {
    encoding: 'utf8',
    timeout: DESKTOP_VERSION_TIMEOUT_MS,
    windowsHide: true,
    windowsVerbatimArguments: plan.windowsVerbatimArguments,
  });
  if (result.error) return undefined;
  const stdout = typeof result.stdout === 'string' ? result.stdout : '';
  const stderr = typeof result.stderr === 'string' ? result.stderr : '';
  return `${stdout}\n${stderr}`;
}

function isFile(filePath: string): boolean {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function readFileSafe(filePath: string): string | undefined {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return undefined;
  }
}

/** Read the dsh package version by walking up from `lib/bin.js` to its package.json. */
export function readDshVersion(binJs: string): string | undefined {
  let dir = path.dirname(binJs);
  for (let depth = 0; depth < 4; depth++) {
    const raw = readFileSafe(path.join(dir, 'package.json'));
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { name?: unknown; version?: unknown };
        if (typeof parsed.version === 'string') {
          if (depth === 0 || parsed.name === '@deepseek-ai/dsh') return parsed.version;
        }
      } catch {
        // ignore malformed package.json and keep walking up
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

type ResolvedSpecTarget = { path: string; launchKind: DshLaunchKind };

function resolveSpecPath(
  spec: ReturnType<typeof collectDshLookupSpecs>[number],
  platform: string
): ResolvedSpecTarget | undefined {
  if (spec.kind === 'script') {
    return isFile(spec.path) ? { path: spec.path, launchKind: 'node' } : undefined;
  }
  if (!isFile(spec.path)) return undefined;
  const content = readFileSafe(spec.path);
  const binJs = content ? resolveShimBinJs(content, path.dirname(spec.path)) : undefined;
  if (binJs && isFile(binJs)) {
    return { path: binJs, launchKind: 'node' };
  }
  // Desktop DeepSeek Harness: dsh.cmd sets ELECTRON_RUN_AS_NODE=1 and runs
  // cli.js from app.asar; there is no lib/bin.js and no package.json fallback.
  if (platform === 'win32' && isDesktopDshShim(content, spec.path)) {
    return { path: spec.path, launchKind: 'desktop-shim' };
  }
  return undefined;
}

function readLocatedVersion(target: ResolvedSpecTarget, options: DshDetectOptions): string | undefined {
  if (target.launchKind === 'node') {
    return readDshVersion(target.path);
  }
  const run = options.runDesktopShim ?? defaultRunDesktopShim;
  return parseDshVersionOutput(run(target.path, ['--version']));
}

export function detectDsh(options: DshDetectOptions): DshDetection {
  if (!isCuaPlatformSupported(options.platform, options.arch)) {
    return { platformSupported: false, versionSupported: false };
  }
  const specs = collectDshLookupSpecs({
    env: options.env,
    platform: options.platform,
    bundledBinJs: options.bundledBinJs,
  });
  for (const spec of specs) {
    const target = resolveSpecPath(spec, options.platform);
    if (!target) continue;
    const version = readLocatedVersion(target, options);
    return {
      platformSupported: true,
      located: {
        binJs: target.path,
        source: spec.source,
        version,
        launchKind: target.launchKind,
      },
      versionSupported: version !== undefined && isDshVersionSupported(version),
    };
  }
  return { platformSupported: true, versionSupported: false };
}
