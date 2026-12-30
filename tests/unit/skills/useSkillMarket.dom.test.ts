import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type {
  SkillMarketItem,
  SkillMarketListResponse,
} from '@/renderer/pages/settings/SkillsSettings/skillMarket/skillMarketTypes';

const { listSkillMarketMock, installMock, deleteSkillMock, messageSuccessMock, messageErrorMock } = vi.hoisted(() => ({
  listSkillMarketMock: vi.fn(),
  installMock: vi.fn(),
  deleteSkillMock: vi.fn(),
  messageSuccessMock: vi.fn(),
  messageErrorMock: vi.fn(),
}));

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return {
    ...actual,
    Message: { ...actual.Message, success: messageSuccessMock, error: messageErrorMock },
  };
});
vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      listSkillMarket: { invoke: (...args: unknown[]) => listSkillMarketMock(...args) },
      installMarketSkill: { invoke: (...args: unknown[]) => installMock(...args) },
      deleteSkill: { invoke: (...args: unknown[]) => deleteSkillMock(...args) },
    },
  },
}));

import { useSkillMarket } from '@/renderer/pages/settings/SkillsSettings/skillMarket/useSkillMarket';

const item = (overrides: Partial<SkillMarketItem> = {}): SkillMarketItem => ({
  name: 'pdf',
  description: 'PDF toolkit',
  source: 'anthropics-skills',
  source_name: 'Anthropic Skills',
  source_kind: 'official',
  url: 'https://github.com/anthropics/skills/tree/main/skills/pdf',
  repo_url: 'https://github.com/anthropics/skills',
  path: 'skills/pdf',
  version: '1.0.0',
  license: 'Apache-2.0',
  stars: null,
  installed: false,
  installed_version: null,
  has_scripts: false,
  source_ref: null,
  ...overrides,
});

const market = (overrides: Partial<SkillMarketListResponse> = {}): SkillMarketListResponse => ({
  items: [item()],
  sources: [
    {
      id: 'anthropics-skills',
      name: 'Anthropic Skills',
      kind: 'official',
      repo_url: 'https://github.com/anthropics/skills',
      license: 'Apache-2.0',
      skill_count: 1,
      fetched_at: 1000,
      stale: false,
      warning: null,
    },
  ],
  fetched_at: 1000,
  stale: false,
  warnings: [],
  ...overrides,
});

const httpError = (status: number, code: string, message = 'backend message') =>
  new BackendHttpError({ method: 'POST', path: '/api/skills/market/install', status, body: { code, error: message } });

beforeEach(() => {
  vi.clearAllMocks();
  listSkillMarketMock.mockResolvedValue(market());
  installMock.mockResolvedValue({
    skill_name: 'pdf',
    source: 'anthropics-skills',
    source_url: 'https://github.com/anthropics/skills',
    source_path: 'skills/pdf',
    has_scripts: false,
    overwritten: false,
    installed_at: 1,
  });
  deleteSkillMock.mockResolvedValue(undefined);
});

describe('useSkillMarket', () => {
  it('loads the catalog on mount without refresh, then exposes items', async () => {
    const { result } = renderHook(() => useSkillMarket());
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(listSkillMarketMock).toHaveBeenCalledWith({});
    expect(result.current.market).toEqual(market());
    expect(result.current.error).toBeNull();
  });

  it('refresh uses ?refresh=true and replaces the catalog on success', async () => {
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    const refreshed = market({ stale: false, warnings: [], fetched_at: 2000 });
    listSkillMarketMock.mockResolvedValueOnce(refreshed);
    act(() => result.current.refreshMarket());
    await waitFor(() => expect(result.current.refreshing).toBe(false));
    expect(listSkillMarketMock).toHaveBeenLastCalledWith({ refresh: true });
    expect(result.current.market?.fetched_at).toBe(2000);
  });

  it('refresh failure keeps the old list and shows a toast (no error block)', async () => {
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    listSkillMarketMock.mockRejectedValueOnce(httpError(502, 'SKILL_MARKET_FETCH_FAILED'));
    act(() => result.current.refreshMarket());
    await waitFor(() => expect(messageErrorMock).toHaveBeenCalledWith('settings.skillsHub.marketLoadErrorToast'));
    expect(result.current.market).toEqual(market());
    expect(result.current.error).toBeNull();
    expect(result.current.refreshing).toBe(false);
  });

  it('reloadMarket failure after the catalog loaded toasts and keeps the catalog (no error block)', async () => {
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    listSkillMarketMock.mockRejectedValueOnce(httpError(502, 'SKILL_MARKET_FETCH_FAILED'));
    act(() => result.current.reloadMarket());
    await waitFor(() => expect(messageErrorMock).toHaveBeenCalledWith('settings.skillsHub.marketLoadErrorToast'));
    expect(result.current.market).toEqual(market());
    expect(result.current.error).toBeNull();
    await waitFor(() => expect(result.current.loading).toBe(false));
  });

  it('initial failure exposes the error block info (code + backend message)', async () => {
    listSkillMarketMock.mockRejectedValueOnce(httpError(503, 'SKILL_MARKET_UNAVAILABLE', 'no cache'));
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toEqual({ code: 'SKILL_MARKET_UNAVAILABLE', message: 'no cache' });
    expect(result.current.market).toBeNull();
  });

  it('install success sends { name, source }, toasts, clears pending and refreshes catalog + skills', async () => {
    const onSkillsChanged = vi.fn();
    const { result } = renderHook(() => useSkillMarket(onSkillsChanged));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.installSkill(item());
    });
    expect(installMock).toHaveBeenCalledWith({ name: 'pdf', source: 'anthropics-skills' });
    expect(messageSuccessMock).toHaveBeenCalledWith('settings.skillsHub.marketInstallSuccess');
    expect(result.current.pending).toEqual({});
    expect(listSkillMarketMock).toHaveBeenCalledTimes(2);
    expect(listSkillMarketMock).toHaveBeenLastCalledWith({});
    expect(onSkillsChanged).toHaveBeenCalledTimes(1);
  });

  it('install overwritten uses the dedicated success toast', async () => {
    installMock.mockResolvedValueOnce({
      skill_name: 'pdf',
      source: 'anthropics-skills',
      source_url: 'https://github.com/anthropics/skills',
      source_path: 'skills/pdf',
      has_scripts: false,
      overwritten: true,
      installed_at: 1,
    });
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.installSkill(item({ installed: true, installed_version: '0.9.0' }));
    });
    expect(messageSuccessMock).toHaveBeenCalledWith('settings.skillsHub.marketInstallOverwritten');
    expect(messageSuccessMock).not.toHaveBeenCalledWith('settings.skillsHub.marketInstallSuccess');
  });

  it('install failure keeps a failed overlay with the mapped error for the retry tooltip', async () => {
    installMock.mockRejectedValueOnce(httpError(409, 'SKILL_MARKET_BUILTIN_CONFLICT'));
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.installSkill(item());
    });
    expect(messageErrorMock).toHaveBeenCalledWith('settings.skillsHub.marketInstallFailedToast');
    expect(result.current.pending['anthropics-skills:pdf']).toEqual({
      status: 'failed',
      error: 'settings.skillsHub.marketErrorBuiltinConflict',
    });
    expect(listSkillMarketMock).toHaveBeenCalledTimes(1);

    // Retry replays the same request body and clears the overlay on success.
    await act(async () => {
      await result.current.installSkill(item());
    });
    expect(installMock).toHaveBeenCalledTimes(2);
    expect(installMock).toHaveBeenLastCalledWith({ name: 'pdf', source: 'anthropics-skills' });
    expect(result.current.pending).toEqual({});
  });

  it('install failure maps shared import errors into the tooltip', async () => {
    installMock.mockRejectedValueOnce(httpError(400, 'SKILL_IMPORT_DISALLOWED_FILE_TYPE'));
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.installSkill(item());
    });
    expect(result.current.pending['anthropics-skills:pdf']).toEqual({
      status: 'failed',
      error: 'settings.skillsHub.importErrors.SKILL_IMPORT_DISALLOWED_FILE_TYPE',
    });
  });

  it('guards against double-install while the same row is in flight', async () => {
    let resolveInstall: (value: unknown) => void = () => {};
    installMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInstall = resolve;
        })
    );
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    let pendingRun: Promise<void> = Promise.resolve();
    act(() => {
      pendingRun = result.current.installSkill(item());
      void result.current.installSkill(item());
    });
    expect(installMock).toHaveBeenCalledTimes(1);
    expect(result.current.pending['anthropics-skills:pdf']).toEqual({ status: 'installing' });
    await act(async () => {
      resolveInstall({
        skill_name: 'pdf',
        source: 'anthropics-skills',
        source_url: '',
        source_path: '',
        has_scripts: false,
        overwritten: false,
        installed_at: 1,
      });
      await pendingRun;
    });
    expect(result.current.pending).toEqual({});
  });

  it('uninstall reuses deleteSkill, toasts success and refreshes catalog + skills', async () => {
    const onSkillsChanged = vi.fn();
    const { result } = renderHook(() => useSkillMarket(onSkillsChanged));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.uninstallSkill(item({ installed: true }));
    });
    expect(deleteSkillMock).toHaveBeenCalledWith({ skill_name: 'pdf' });
    expect(messageSuccessMock).toHaveBeenCalledWith('settings.skillsHub.marketUninstallSuccess');
    expect(listSkillMarketMock).toHaveBeenCalledTimes(2);
    expect(onSkillsChanged).toHaveBeenCalledTimes(1);
    expect(result.current.pending).toEqual({});
  });

  it('uninstall failure toasts and clears the overlay (row returns to installed)', async () => {
    deleteSkillMock.mockRejectedValueOnce(new Error('boom'));
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.uninstallSkill(item({ installed: true }));
    });
    expect(messageErrorMock).toHaveBeenCalledWith('settings.skillsHub.marketUninstallFailedToast');
    expect(result.current.pending).toEqual({});
    expect(listSkillMarketMock).toHaveBeenCalledTimes(1);
  });

  it('reloadMarket re-reads without forcing refresh', async () => {
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.reloadMarket());
    await waitFor(() => expect(listSkillMarketMock).toHaveBeenCalledTimes(2));
    expect(listSkillMarketMock).toHaveBeenLastCalledWith({});
  });

  it('retryLoad forces refresh after an initial error', async () => {
    listSkillMarketMock.mockRejectedValueOnce(httpError(503, 'SKILL_MARKET_UNAVAILABLE'));
    const { result } = renderHook(() => useSkillMarket());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).not.toBeNull();
    listSkillMarketMock.mockResolvedValueOnce(market());
    act(() => result.current.retryLoad());
    await waitFor(() => expect(result.current.market).toEqual(market()));
    expect(listSkillMarketMock).toHaveBeenLastCalledWith({ refresh: true });
    expect(result.current.error).toBeNull();
  });
});
