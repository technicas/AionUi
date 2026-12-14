import { describe, expect, it } from 'vitest';
import {
  buildBuiltinWebsearchServer,
  reconcileBuiltinWebsearchTransport,
} from '../../../packages/desktop/src/process/utils/builtinWebsearchServer';

describe('builtin websearch registration', () => {
  const scriptPath = 'C:/app/out/main/builtin-mcp-websearch.js';
  const server = buildBuiltinWebsearchServer(scriptPath);

  it('is a non-builtin, enabled stdio server run by node', () => {
    expect(server.name).toBe('aionui-websearch');
    expect(server.builtin).toBe(false);
    expect(server.enabled).toBe(true);
    expect(server.transport).toMatchObject({ type: 'stdio', command: 'node', args: [scriptPath] });
  });

  it('carries a portable original_json for the settings UI', () => {
    expect(server.original_json).toContain('aionui-websearch');
    expect(server.original_json).toContain('builtin-mcp-websearch.js');
  });

  it('repairs only the script path, keeping user command and env edits', () => {
    const reconciled = reconcileBuiltinWebsearchTransport(
      {
        command: 'C:/custom/node.exe',
        args: ['C:/old/install/builtin-mcp-websearch.js', '--verbose'],
        env: { AIONUI_WEBSEARCH_SEARXNG_URL: 'http://localhost:8888/search' },
      },
      scriptPath
    );
    expect(reconciled?.transport).toMatchObject({
      command: 'C:/custom/node.exe',
      args: [scriptPath, '--verbose'],
      env: { AIONUI_WEBSEARCH_SEARXNG_URL: 'http://localhost:8888/search' },
    });
    expect(reconciled?.original_json).toContain('AIONUI_WEBSEARCH_SEARXNG_URL');
  });

  it('does nothing when the path already matches', () => {
    expect(reconcileBuiltinWebsearchTransport({ command: 'node', args: [scriptPath] }, scriptPath)).toBeUndefined();
  });
});
