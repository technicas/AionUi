#!/usr/bin/env node
/**
 * Entry point for the built-in CUA (Computer Use) MCP wrapper.
 *
 * Compiled by scripts/build-mcp-servers.js into out/main/builtin-mcp-cua.js and
 * executed by the runtime node. stdout is the MCP protocol channel; diagnostics
 * go to stderr and never include tool arguments, code or screen content.
 *
 * Responsibilities: platform gate, locate local dsh, version gate, DSH_HOME /
 * DSH_CUA_CONSENT defaults, launch `node <dsh>/lib/bin.js --profile cua-mcp`
 * (npm installs) or `cmd.exe /c <shim> --profile cua-mcp` (desktop DeepSeek
 * Harness shim), forward stdio, and tear down the whole child process tree
 * when the MCP client closes stdin or the wrapper is signalled.
 */

import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { CUA_DSH_MIN_VERSION } from '../../../common/config/constants';
import { detectDsh } from './cua/detect';
import {
  buildDshChildEnv,
  buildDshSpawnPlan,
  buildKillTreePlan,
  CUA_INSTALL_COMMAND,
  isCuaPlatformSupported,
} from './cua/launch';

function log(message: string): void {
  process.stderr.write(`[builtin-mcp-cua] ${message}\n`);
}

const bundledDir = path.dirname(process.argv[1] || __filename);

if (!isCuaPlatformSupported(process.platform, process.arch)) {
  log(`CUA is only supported on Windows 11 x64 and macOS 14+. Current: ${process.platform}/${process.arch}.`);
  process.exit(1);
}

const detection = detectDsh({
  env: process.env,
  platform: process.platform,
  arch: process.arch,
  bundledBinJs: path.join(bundledDir, 'dsh', 'lib', 'bin.js'),
});

if (!detection.located) {
  log(`dsh was not found. Install it with: ${CUA_INSTALL_COMMAND}`);
  process.exit(1);
}

if (!detection.versionSupported) {
  log(
    `dsh ${detection.located.version ?? '(unknown version)'} is unsupported; ${CUA_DSH_MIN_VERSION} or newer is required.`
  );
  process.exit(1);
}

const located = detection.located;
const defaultDshHome = path.join(os.homedir(), '.aionui', 'dsh-home');
const childEnv = buildDshChildEnv(process.env, defaultDshHome);
const spawnPlan = buildDshSpawnPlan(located, {
  nodeExecPath: process.execPath,
  platform: process.platform,
  comspec: process.env.ComSpec,
});

log(
  `starting dsh ${located.version ?? ''} from ${located.binJs}` +
    (located.launchKind === 'desktop-shim' ? ' (desktop shim)' : '')
);

const child = spawn(spawnPlan.command, spawnPlan.args, {
  env: { ...childEnv, ...spawnPlan.extraEnv } as NodeJS.ProcessEnv,
  stdio: ['pipe', 'pipe', 'pipe'],
  windowsHide: true,
  detached: process.platform !== 'win32',
  ...(spawnPlan.windowsVerbatimArguments ? { windowsVerbatimArguments: true } : {}),
});

let childExited = false;
let terminating = false;

function killChildTree(): void {
  const pid = child.pid;
  if (!pid || childExited || terminating) return;
  terminating = true;
  const plan = buildKillTreePlan(process.platform, pid);
  try {
    if (plan.kind === 'taskkill') {
      spawnSync('taskkill', plan.args, { windowsHide: true, stdio: 'ignore' });
    } else {
      process.kill(plan.pid, plan.signal);
    }
  } catch {
    // Process already gone or not signalable — nothing else to do.
  }
}

child.on('error', (error) => {
  log(`failed to start dsh: ${error.message}`);
  process.exit(1);
});

child.on('close', (code, signal) => {
  childExited = true;
  log(`dsh exited code=${code ?? 'null'} signal=${signal ?? 'null'}`);
  process.exit(code ?? (signal ? 1 : 0));
});

child.stdin.on('error', () => {
  // EPIPE after child exit is expected; ignore.
});
child.stdout.on('data', (chunk: Buffer) => {
  process.stdout.write(chunk);
});
child.stderr.on('data', (chunk: Buffer) => {
  process.stderr.write(chunk);
});

process.stdin.pipe(child.stdin);
process.stdin.on('end', () => {
  child.stdin.end();
  killChildTree();
});
process.stdin.on('close', () => {
  killChildTree();
});

const handleSignal = (signal: NodeJS.Signals): void => {
  killChildTree();
  process.exit(signal === 'SIGINT' ? 130 : 143);
};
process.on('SIGINT', () => handleSignal('SIGINT'));
process.on('SIGTERM', () => handleSignal('SIGTERM'));
process.on('exit', () => killChildTree());
