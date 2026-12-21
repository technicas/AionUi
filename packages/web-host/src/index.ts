import type { WebHostOptions, WebHostHandle } from './types.js';

export type { AppMetadata, BackendBinaryResolver, WebHostOptions, WebHostHandle } from './types.js';
export {
  startStaticServer,
  stopStaticServer,
  REMOTE_WEBUI_REQUIRES_AUTH_MESSAGE,
  AIONCORE_AUTH_PHASE_HEADER,
  AIONCORE_PHASE1_REQUIRED_MESSAGE,
  AUTH_PROBE_TIMEOUT_MS,
  checkBackendAuthCapability,
} from './static-server.js';
export type { StaticServerOptions, StaticServerHandle, BackendAuthCapability } from './static-server.js';

// Backend launcher exports (M4)
export {
  BackendStartupCancelledError,
  BackendLifecycleManager,
  buildSpawnArgs,
  buildSpawnEnv,
  findAvailablePort,
  startBackend,
  stopBackend,
} from './backend-launcher.js';
export type { BackendDirConfig, BackendLaunchOptions, BackendHandle, BackendStartOptions } from './backend-launcher.js';

/**
 * Start WebHost (main entry point).
 *
 * Orchestrates backend-launcher + static-server. web-host itself holds no
 * persistent configuration — callers (Electron main process, `bun run webui`
 * CLI) are responsible for resolving port / allowRemote from their own source
 * of truth (Electron ProcessConfig, CLI flags, env vars).
 */
export async function startWebHost(opts: WebHostOptions): Promise<WebHostHandle> {
  const { startBackend } = await import('./backend-launcher.js');
  const { startStaticServer, checkBackendAuthCapability, AIONCORE_PHASE1_REQUIRED_MESSAGE } =
    await import('./static-server.js');

  // 1. Start backend (M4)
  let backendHandle;
  if (opts.backend.kind === 'ownBackend') {
    if (opts.backend.local === false && !opts.backend.bootstrapSecret) {
      throw new Error('bootstrapSecret is required when local=false');
    }
    backendHandle = await startBackend({
      app: opts.app,
      resolveBackend: opts.backend.resolveBackend,
      dataDir: opts.dataDir,
      logDir: opts.logDir,
      dirs: opts.dirs,
      local: opts.backend.local,
      bootstrapSecret: opts.backend.bootstrapSecret,
    });
    if (opts.backend.local === false) {
      // Fail fast on an older AionCore that lacks the Phase 1 capability
      // header instead of serving a remote WebUI without Phase 1 hardening.
      const capability = await checkBackendAuthCapability(backendHandle.port);
      if (capability !== 'ok') {
        await backendHandle.stop();
        throw new Error(
          capability === 'unreachable'
            ? `AionCore did not answer the Phase 1 auth capability probe on 127.0.0.1:${backendHandle.port}; use the AionCore bundled with this AionUi release`
            : AIONCORE_PHASE1_REQUIRED_MESSAGE
        );
      }
    }
  } else {
    // useExistingBackend: create a fake handle
    backendHandle = {
      port: opts.backend.port,
      stop: async () => {
        // no-op: external backend
      },
    };
  }

  let staticHandle;
  try {
    // 2. Start static-server (M5)
    staticHandle = await startStaticServer({
      staticDir: opts.staticDir,
      backendPort: backendHandle.port,
      port: opts.port,
      allowRemote: opts.allowRemote ?? false,
    });
  } catch (err) {
    // If static-server fails, clean up backend
    await backendHandle.stop();
    throw err;
  }

  // 3. Return combined handle
  return {
    port: staticHandle.port,
    host: staticHandle.host,
    backendPort: backendHandle.port,
    url: staticHandle.url,
    localUrl: staticHandle.localUrl,
    networkUrl: staticHandle.networkUrl,
    lanIP: staticHandle.lanIP,
    async stop() {
      await staticHandle.stop();
      await backendHandle.stop();
    },
  };
}
