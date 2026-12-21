/**
 * Main-process wrapper around the dsh probe, returning the renderer-facing
 * `CuaDetectionResult` (status + install guidance).
 */

import { CUA_DSH_MIN_VERSION } from '@/common/config/constants';
import type { CuaDetectionResult } from '@/common/types/cua';
import { detectDsh } from '../resources/builtinMcp/cua/detect';
import { CUA_INSTALL_COMMAND, isCuaPlatformSupported } from '../resources/builtinMcp/cua/launch';

export type DetectCuaSupportOptions = {
  env?: Record<string, string | undefined>;
  platform?: string;
  arch?: string;
  bundledDir?: string;
};

export function detectCuaSupport(options: DetectCuaSupportOptions = {}): CuaDetectionResult {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const arch = options.arch ?? process.arch;
  const base = {
    platform,
    arch,
    minVersion: CUA_DSH_MIN_VERSION,
    installCommand: CUA_INSTALL_COMMAND,
  };
  if (!isCuaPlatformSupported(platform, arch)) {
    return { ...base, status: 'platform_unsupported' };
  }
  const detection = detectDsh({
    env,
    platform,
    arch,
    bundledBinJs: options.bundledDir ? `${options.bundledDir}/dsh/lib/bin.js` : undefined,
  });
  if (!detection.located) {
    return { ...base, status: 'not_installed' };
  }
  if (!detection.versionSupported) {
    return { ...base, status: 'version_too_low', version: detection.located.version, dshBin: detection.located.binJs };
  }
  return {
    ...base,
    status: 'ok',
    version: detection.located.version,
    dshBin: detection.located.binJs,
  };
}
