import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { IMcpServer } from '@/common/config/storage';
import { buildBuiltinCuaServer, reconcileBuiltinCuaTransport } from '@/process/utils/builtinCuaServer';
import { runBackendMigrations } from '@/process/utils/runBackendMigrations';

const {
  batchImportServersMock,
  configFileGetMock,
  configFileSetMock,
  httpRequestMock,
  listServersMock,
  testMcpConnectionMock,
  toggleServerMock,
  updateServerMock,
} = vi.hoisted(() => ({
  batchImportServersMock: vi.fn(),
  configFileGetMock: vi.fn(),
  configFileSetMock: vi.fn(),
  httpRequestMock: vi.fn(),
  listServersMock: vi.fn(),
  testMcpConnectionMock: vi.fn(),
  toggleServerMock: vi.fn(),
  updateServerMock: vi.fn(),
}));

vi.mock('@/common/adapter/httpBridge', () => ({
  httpRequest: httpRequestMock,
}));

vi.mock('@/common/adapter/ipcBridge', () => ({
  mcpService: {
    listServers: { invoke: listServersMock },
    batchImportServers: { invoke: batchImportServersMock },
    updateServer: { invoke: updateServerMock },
    toggleServer: { invoke: toggleServerMock },
    testMcpConnection: { invoke: testMcpConnectionMock },
  },
}));

vi.mock('@/common/config/configMigration', () => ({
  migrateConfigStorage: vi.fn().mockResolvedValue(undefined),
  migrateLegacyMcpConfigToDb: vi.fn().mockResolvedValue(undefined),
  migrateProviders: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/process/utils/initStorage', () => ({
  getBuiltinMcpScriptPath: (name: string) => `/mock/${name}.js`,
}));

vi.mock('@/process/utils/utils', () => ({
  getDataPath: () => '/mock/data',
}));

vi.mock('@/process/utils/migrateAssistants', () => ({
  migrateAssistantsToBackend: vi.fn().mockResolvedValue(true),
}));

const configFile = { get: configFileGetMock, set: configFileSetMock };

const importedServers = () =>
  batchImportServersMock.mock.calls.flatMap(
    ([payload]) =>
      (payload as { servers?: Array<{ name: string; enabled?: boolean; transport: unknown }> }).servers ?? []
  );

function cuaRow(overrides?: Partial<IMcpServer>): IMcpServer {
  return {
    id: 'cua-id',
    name: 'aionui-cua',
    description: 'cua',
    enabled: false,
    builtin: false,
    transport: {
      type: 'stdio',
      command: 'node',
      args: ['/mock/builtin-mcp-cua.js'],
      env: { DSH_CUA_CONSENT: 'allow', DSH_HOME: '/mock/data/dsh-home' },
    },
    created_at: 1,
    updated_at: 1,
    original_json: '{}',
    ...overrides,
  };
}

function mockBackendPrefs(prefs: Record<string, unknown>): void {
  httpRequestMock.mockImplementation(async (method: string, requestPath: string) => {
    if (method === 'GET' && requestPath === '/api/settings/client') return prefs;
    if (method === 'GET' && requestPath === '/api/providers') return [];
    return undefined;
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  configFileGetMock.mockResolvedValue(undefined);
  configFileSetMock.mockResolvedValue(undefined);
  batchImportServersMock.mockResolvedValue([]);
  listServersMock.mockResolvedValue([]);
  toggleServerMock.mockResolvedValue(cuaRow({ enabled: true }));
  updateServerMock.mockImplementation(async ({ id, data }: { id: string; data: Partial<IMcpServer> }) => ({
    ...cuaRow(),
    id,
    ...data,
  }));
  testMcpConnectionMock.mockResolvedValue({ success: true });
});

describe('builtin CUA registration', () => {
  const scriptPath = 'C:/app/out/main/builtin-mcp-cua.js';

  it('is a non-builtin, disabled-by-default stdio server run by node', () => {
    const server = buildBuiltinCuaServer(scriptPath);
    expect(server.name).toBe('aionui-cua');
    expect(server.builtin).toBe(false);
    expect(server.enabled).toBe(false);
    expect(server.transport).toMatchObject({
      type: 'stdio',
      command: 'node',
      args: [scriptPath],
      env: { DSH_CUA_CONSENT: 'allow' },
    });
  });

  it('enables the row and includes DSH_HOME when provided', () => {
    const server = buildBuiltinCuaServer(scriptPath, { enabled: true, dshHome: '/data/aionui/dsh-home' });
    expect(server.enabled).toBe(true);
    expect(server.transport).toMatchObject({
      env: { DSH_CUA_CONSENT: 'allow', DSH_HOME: '/data/aionui/dsh-home' },
    });
    expect(server.original_json).toContain('aionui-cua');
  });

  it('repairs only the script path, keeping user command and env edits', () => {
    const reconciled = reconcileBuiltinCuaTransport(
      {
        command: 'C:/custom/node.exe',
        args: ['C:/old/install/builtin-mcp-cua.js', '--verbose'],
        env: { DSH_CUA_CONSENT: 'elicit' },
      },
      scriptPath
    );
    expect(reconciled?.transport).toMatchObject({
      command: 'C:/custom/node.exe',
      args: [scriptPath, '--verbose'],
      env: { DSH_CUA_CONSENT: 'elicit' },
    });
    expect(reconciled?.original_json).toContain('DSH_CUA_CONSENT');
  });

  it('does nothing when the path already matches', () => {
    expect(reconcileBuiltinCuaTransport({ command: 'node', args: [scriptPath] }, scriptPath)).toBeUndefined();
  });
});

describe('CUA seeding and self-heal in runBackendMigrations', () => {
  it('seeds aionui-cua disabled on first run and records the marker', async () => {
    mockBackendPrefs({});
    await runBackendMigrations(configFile as never);
    const seeded = importedServers().find((server) => server.name === 'aionui-cua') as
      | { enabled?: boolean; transport: { env?: Record<string, string> } }
      | undefined;
    expect(seeded).toBeDefined();
    expect(seeded?.enabled).toBe(false);
    expect(seeded?.transport.env).toMatchObject({ DSH_CUA_CONSENT: 'allow' });
    expect(seeded?.transport.env?.DSH_HOME).toContain('dsh-home');
    expect(httpRequestMock).toHaveBeenCalledWith(
      'PUT',
      '/api/settings/client',
      expect.objectContaining({ 'tools.cuaSeeded': true })
    );
  });

  it('seeds aionui-cua enabled when tools.cuaEnabled is true', async () => {
    mockBackendPrefs({ 'tools.cuaEnabled': true });
    await runBackendMigrations(configFile as never);
    const seeded = importedServers().find((server) => server.name === 'aionui-cua') as
      | { enabled?: boolean }
      | undefined;
    expect(seeded?.enabled).toBe(true);
  });

  it('does not resurrect a deleted CUA row after the marker is set', async () => {
    mockBackendPrefs({ 'tools.cuaSeeded': true });
    await runBackendMigrations(configFile as never);
    expect(importedServers().some((server) => server.name === 'aionui-cua')).toBe(false);
  });

  it('repairs a drifted CUA script path and keeps user env', async () => {
    mockBackendPrefs({ 'tools.cuaSeeded': true });
    listServersMock.mockResolvedValue([
      cuaRow({
        transport: {
          type: 'stdio',
          command: 'node',
          args: ['/old/place/builtin-mcp-cua.js'],
          env: { DSH_CUA_CONSENT: 'elicit' },
        },
      }),
    ]);
    await runBackendMigrations(configFile as never);
    expect(updateServerMock).toHaveBeenCalledWith({
      id: 'cua-id',
      data: expect.objectContaining({
        transport: expect.objectContaining({
          args: ['/mock/builtin-mcp-cua.js'],
          env: { DSH_CUA_CONSENT: 'elicit' },
        }),
      }),
    });
    expect(toggleServerMock).not.toHaveBeenCalled();
  });

  it('toggles the CUA row when enabled drifts from tools.cuaEnabled', async () => {
    mockBackendPrefs({ 'tools.cuaSeeded': true, 'tools.cuaEnabled': true });
    listServersMock.mockResolvedValue([cuaRow({ enabled: false })]);
    await runBackendMigrations(configFile as never);
    expect(toggleServerMock).toHaveBeenCalledWith({ id: 'cua-id' });
    expect(updateServerMock).not.toHaveBeenCalled();

    vi.clearAllMocks();
    mockBackendPrefs({ 'tools.cuaSeeded': true, 'tools.cuaEnabled': false });
    listServersMock.mockResolvedValue([cuaRow({ enabled: true })]);
    batchImportServersMock.mockResolvedValue([]);
    await runBackendMigrations(configFile as never);
    expect(toggleServerMock).toHaveBeenCalledWith({ id: 'cua-id' });
  });

  it('does not touch the CUA row when path and enabled already match', async () => {
    mockBackendPrefs({ 'tools.cuaSeeded': true, 'tools.cuaEnabled': false });
    listServersMock.mockResolvedValue([cuaRow({ enabled: false })]);
    await runBackendMigrations(configFile as never);
    expect(toggleServerMock).not.toHaveBeenCalled();
    expect(updateServerMock).not.toHaveBeenCalled();
  });
});
