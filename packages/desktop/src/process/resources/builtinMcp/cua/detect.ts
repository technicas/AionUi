/**
 * Filesystem probe for a locally installed `@deepseek-ai/dsh`.
 *
 * Shared by the built-in CUA wrapper (stderr diagnostics + version gate) and
 * the main-process settings detection bridge.
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  collectDshLookupSpecs,
  isCuaPlatformSupported,
  isDshVersionSupported,
  resolveShimBinJs,
  type DshLookupOptions,
  type DshLookupSource,
} from './launch';

export type LocatedDsh = {
  binJs: string;
  source: DshLookupSource;
  version?: string;
};

export type DshDetection = {
  platformSupported: boolean;
  located?: LocatedDsh;
  versionSupported: boolean;
};

export type DshDetectOptions = DshLookupOptions & { arch: string };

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

function resolveSpecPath(spec: ReturnType<typeof collectDshLookupSpecs>[number]): string | undefined {
  if (spec.kind === 'script') return isFile(spec.path) ? spec.path : undefined;
  if (!isFile(spec.path)) return undefined;
  const content = readFileSafe(spec.path);
  if (!content) return undefined;
  const binJs = resolveShimBinJs(content, path.dirname(spec.path));
  return binJs && isFile(binJs) ? binJs : undefined;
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
    const binJs = resolveSpecPath(spec);
    if (!binJs) continue;
    const version = readDshVersion(binJs);
    return {
      platformSupported: true,
      located: { binJs, source: spec.source, version },
      versionSupported: version !== undefined && isDshVersionSupported(version),
    };
  }
  return { platformSupported: true, versionSupported: false };
}
