/**
 * @vitest-environment node
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

type HttpCall = {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
};

const httpBridgeMocks = vi.hoisted(() => {
  const calls: HttpCall[] = [];
  const provider =
    (method: HttpCall['method']) =>
    <Data, Params = undefined>(path: string | ((params: Params) => string), mapBody?: (params: Params) => unknown) => ({
      provider: vi.fn(),
      invoke: vi.fn(async (params?: Params) => {
        const resolvedPath = typeof path === 'function' ? path(params as Params) : path;
        calls.push({
          method,
          path: resolvedPath,
          body: mapBody && params !== undefined ? mapBody(params as Params) : undefined,
        });
        return { ok: true } as Data;
      }),
    });
  const emitter = () => ({ on: vi.fn(() => vi.fn()), emit: vi.fn() });

  return {
    calls,
    httpGet: provider('GET'),
    httpPost: provider('POST'),
    httpPut: provider('PUT'),
    httpPatch: provider('PATCH'),
    httpDelete: provider('DELETE'),
    httpRequest: vi.fn(),
    stubProvider: vi.fn((name: string, defaultValue: unknown) => ({
      provider: vi.fn(),
      invoke: vi.fn(async () => defaultValue),
    })),
    withResponseMap: vi.fn(
      (inner: { invoke: (params?: unknown) => Promise<unknown> }, map: (raw: unknown) => unknown) => ({
        provider: inner.provider ?? vi.fn(),
        invoke: vi.fn(async (params?: unknown) => map(await inner.invoke(params))),
      })
    ),
    wsEmitter: vi.fn(emitter),
    wsMappedEmitter: vi.fn(emitter),
    stubEmitter: vi.fn(emitter),
  };
});

vi.mock('@/common/adapter/httpBridge', () => httpBridgeMocks);

vi.mock('@/common/platform/bridge', () => ({
  bridge: {
    buildProvider: vi.fn(() => ({ provider: vi.fn(), invoke: vi.fn() })),
    buildEmitter: vi.fn(() => ({ on: vi.fn(() => vi.fn()), emit: vi.fn() })),
  },
}));

describe('ipcBridge REQ-056 skill market / URL import adapter', () => {
  beforeEach(() => {
    httpBridgeMocks.calls.length = 0;
  });

  it('lists the market without refresh by default and with ?refresh=true when forced', async () => {
    const { fs } = await import('@/common/adapter/ipcBridge');
    await fs.listSkillMarket.invoke({});
    await fs.listSkillMarket.invoke({ refresh: true });
    expect(httpBridgeMocks.calls).toEqual([
      { method: 'GET', path: '/api/skills/market', body: undefined },
      { method: 'GET', path: '/api/skills/market?refresh=true', body: undefined },
    ]);
  });

  it('installs with body { name, source } and never a version', async () => {
    const { fs } = await import('@/common/adapter/ipcBridge');
    await fs.installMarketSkill.invoke({ name: 'pdf', source: 'anthropics-skills' });
    expect(httpBridgeMocks.calls[0]).toEqual({
      method: 'POST',
      path: '/api/skills/market/install',
      body: { name: 'pdf', source: 'anthropics-skills' },
    });
    expect(Object.keys(httpBridgeMocks.calls[0].body as object)).toEqual(['name', 'source']);
  });

  it('imports from URL with body { url }', async () => {
    const { fs } = await import('@/common/adapter/ipcBridge');
    await fs.importSkillFromUrl.invoke({ url: 'https://github.com/owner/repo' });
    expect(httpBridgeMocks.calls[0]).toEqual({
      method: 'POST',
      path: '/api/skills/import-url',
      body: { url: 'https://github.com/owner/repo' },
    });
  });

  it('reuses DELETE /api/skills/{name} for uninstall (no dedicated market endpoint)', async () => {
    const { fs } = await import('@/common/adapter/ipcBridge');
    await fs.deleteSkill.invoke({ skill_name: 'pdf' });
    expect(httpBridgeMocks.calls[0]).toEqual({
      method: 'DELETE',
      path: '/api/skills/pdf',
      body: undefined,
    });
  });
});
