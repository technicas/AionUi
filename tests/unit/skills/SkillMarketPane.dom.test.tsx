import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type {
  SkillMarketItem,
  SkillMarketListResponse,
} from '@/renderer/pages/settings/SkillsSettings/skillMarket/skillMarketTypes';

const {
  listSkillMarketMock,
  installMock,
  deleteSkillMock,
  messageSuccessMock,
  messageErrorMock,
  modalConfirmMock,
  openExternalUrlMock,
} = vi.hoisted(() => ({
  listSkillMarketMock: vi.fn(),
  installMock: vi.fn(),
  deleteSkillMock: vi.fn(),
  messageSuccessMock: vi.fn(),
  messageErrorMock: vi.fn(),
  modalConfirmMock: vi.fn(),
  openExternalUrlMock: vi.fn(async () => undefined),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (!params) return key;
      const entries = Object.entries(params).filter(([k]) => k !== 'defaultValue');
      return entries.length ? `${key}(${entries.map(([k, v]) => `${k}=${v}`).join(',')})` : key;
    },
    i18n: { language: 'en' },
  }),
}));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return {
    ...actual,
    Message: { ...actual.Message, success: messageSuccessMock, error: messageErrorMock },
    Modal: Object.assign(actual.Modal, { confirm: modalConfirmMock }),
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
vi.mock('@/renderer/utils/platform', () => ({
  openExternalUrl: (...args: unknown[]) => openExternalUrlMock(...args),
}));
vi.mock('@/renderer/services/i18n/format', () => ({
  formatDateTime: () => '12-23 11:20',
}));

import SkillMarketPane from '@/renderer/pages/settings/SkillsSettings/skillMarket/SkillMarketPane';

const item = (overrides: Partial<SkillMarketItem> = {}): SkillMarketItem => ({
  name: 'pdf',
  description: 'PDF toolkit',
  source: 'anthropics-skills',
  source_name: 'Anthropic Skills',
  source_kind: 'official',
  url: 'https://github.com/anthropics/skills/tree/main/skills/pdf',
  repo_url: 'https://github.com/anthropics/skills',
  path: 'skills/pdf',
  version: '2.0.0',
  license: 'Apache-2.0',
  stars: null,
  installed: false,
  installed_version: null,
  has_scripts: false,
  source_ref: 'main@abc123def456',
  ...overrides,
});

const sources = [
  {
    id: 'anthropics-skills',
    name: 'Anthropic Skills',
    kind: 'official' as const,
    repo_url: 'https://github.com/anthropics/skills',
    license: 'Apache-2.0',
    skill_count: 1,
    fetched_at: 1000,
    stale: false,
    warning: null,
  },
  {
    id: 'trailofbits-skills',
    name: 'Trail of Bits Skills',
    kind: 'security' as const,
    repo_url: 'https://github.com/trailofbits/skills',
    license: 'CC-BY-SA-4.0',
    skill_count: 1,
    fetched_at: 1000,
    stale: false,
    warning: null,
  },
];

const market = (overrides: Partial<SkillMarketListResponse> = {}): SkillMarketListResponse => ({
  items: [item()],
  sources,
  fetched_at: 1000,
  stale: false,
  warnings: [],
  ...overrides,
});

const renderPane = (props: Partial<React.ComponentProps<typeof SkillMarketPane>> = {}) => {
  const onOpenSkill = vi.fn();
  const onSkillsChanged = vi.fn();
  const onImportUrl = vi.fn();
  const utils = render(
    <SkillMarketPane
      searchQuery=''
      onOpenSkill={onOpenSkill}
      onSkillsChanged={onSkillsChanged}
      onImportUrl={onImportUrl}
      {...props}
    />
  );
  return { ...utils, onOpenSkill, onSkillsChanged, onImportUrl };
};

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

afterEach(cleanup);

describe('SkillMarketPane', () => {
  it('shows the first-load block (Spin + aria-busy) before the catalog resolves', async () => {
    let resolveList: (value: SkillMarketListResponse) => void = () => {};
    listSkillMarketMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveList = resolve;
        })
    );
    renderPane();
    expect(screen.getByTestId('market-loading')).toHaveTextContent('settings.skillsHub.marketLoading');
    expect(screen.getByTestId('skill-market-pane')).toHaveAttribute('aria-busy', 'true');
    await act(async () => {
      resolveList(market());
    });
    expect(screen.queryByTestId('market-loading')).toBeNull();
    expect(screen.getByTestId('skill-market-pane')).not.toHaveAttribute('aria-busy');
  });

  it('renders the catalog hint, controls and row anatomy (version, kind chip, source link)', async () => {
    listSkillMarketMock.mockResolvedValue(
      market({
        items: [
          item(),
          item({
            name: 'code-security-audit',
            description: 'Security audit',
            source: 'trailofbits-skills',
            source_name: 'Trail of Bits Skills',
            source_kind: 'security',
            version: null,
            has_scripts: true,
            url: 'https://github.com/trailofbits/skills/tree/main/plugins/code-security-audit',
          }),
        ],
        sources,
      })
    );
    const { onOpenSkill } = renderPane();
    expect(await screen.findByTestId('market-hint')).toHaveTextContent(
      'settings.skillsHub.marketHint(count=2,sources=Anthropic Skills, Trail of Bits Skills,time=12-23 11:20)'
    );
    expect(screen.getByTestId('market-filter-source')).toHaveTextContent('settings.skillsHub.marketFilterAllSources');
    expect(screen.getByTestId('market-filter-installed')).toHaveTextContent('settings.skillsHub.marketFilterAll');

    const row = screen.getByTestId('market-skill-row-pdf');
    expect(row).toHaveTextContent('pdf');
    expect(row).toHaveTextContent('v2.0.0');
    expect(screen.getByTestId('market-skill-kind-pdf')).toHaveTextContent('settings.skillsHub.marketKindOfficial');
    expect(screen.queryByTestId('market-skill-scripts-pdf')).toBeNull();
    expect(screen.getByTestId('btn-market-install-pdf')).toHaveAttribute(
      'title',
      'settings.skillsHub.installNoRunHint'
    );
    // Uninstalled rows are not clickable and the name is a span, not a button.
    fireEvent.click(row);
    expect(onOpenSkill).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'settings.skillsHub.marketOpenDetails' })).toBeNull();

    const securityRow = screen.getByTestId('market-skill-row-code-security-audit');
    expect(securityRow.textContent).not.toContain('vnull');
    expect(screen.getByTestId('market-skill-kind-code-security-audit')).toHaveTextContent(
      'settings.skillsHub.marketKindSecurity'
    );
    expect(screen.getByTestId('market-skill-scripts-code-security-audit')).toHaveAttribute(
      'title',
      'settings.skillsHub.marketScriptBadgeTitle'
    );

    const link = screen.getByTestId('market-skill-row-pdf').querySelector('a');
    expect(link).not.toBeNull();
    expect(link).toHaveAttribute('href', 'https://github.com/anthropics/skills/tree/main/skills/pdf');
    expect(link).toHaveAttribute('aria-label', 'settings.skillsHub.marketOpenSource');
    expect(link).toHaveAttribute(
      'title',
      'https://github.com/anthropics/skills/tree/main/skills/pdf\nmain@abc123def456'
    );
    fireEvent.click(link as HTMLElement);
    expect(openExternalUrlMock).toHaveBeenCalledWith('https://github.com/anthropics/skills/tree/main/skills/pdf');
  });

  it('exposes both filter selects with accessible group names (Arco drops aria-label on Select)', async () => {
    renderPane();
    await screen.findByTestId('market-hint');
    const sourceGroup = screen.getByRole('group', { name: 'settings.skillsHub.marketFilterAllSources' });
    const installedGroup = screen.getByRole('group', { name: 'settings.skillsHub.marketFilterAll' });
    expect(sourceGroup.querySelector('[data-testid="market-filter-source"]')).not.toBeNull();
    expect(installedGroup.querySelector('[data-testid="market-filter-installed"]')).not.toBeNull();
  });

  it('hides the source filter when there is only one source and shows marketHintNoTime without fetched_at', async () => {
    listSkillMarketMock.mockResolvedValue(
      market({
        sources: [sources[0]],
        fetched_at: null,
      })
    );
    renderPane();
    expect(await screen.findByTestId('market-hint')).toHaveTextContent(
      'settings.skillsHub.marketHintNoTime(count=1,sources=Anthropic Skills)'
    );
    expect(screen.queryByTestId('market-filter-source')).toBeNull();
  });

  it('shows installed / update_available rows with chips and opens details only for installed rows', async () => {
    listSkillMarketMock.mockResolvedValue(
      market({
        items: [
          item({ name: 'installed-skill', installed: true, version: '1.0.0', installed_version: '1.0.0' }),
          item({ name: 'update-skill', installed: true, version: '2.0.0', installed_version: '1.0.0' }),
          item({ name: 'null-version-skill', installed: true, version: null, installed_version: '1.0.0' }),
        ],
      })
    );
    const { onOpenSkill } = renderPane();
    const installedRow = await screen.findByTestId('market-skill-row-installed-skill');
    expect(screen.getByTestId('market-skill-installed-installed-skill')).toBeInTheDocument();
    expect(screen.queryByTestId('market-skill-update-installed-skill')).toBeNull();
    expect(screen.getByTestId('btn-market-uninstall-installed-skill')).toBeInTheDocument();
    expect(screen.getByTestId('market-skill-update-update-skill')).toHaveTextContent(
      'settings.skillsHub.marketUpdateAvailable'
    );
    // P5-1760 ②: an update-available row shows only the update chip, not both.
    expect(screen.queryByTestId('market-skill-installed-update-skill')).toBeNull();
    expect(screen.getByTestId('btn-market-update-update-skill')).toBeInTheDocument();
    // null installed_version => no update available
    expect(screen.queryByTestId('market-skill-update-null-version-skill')).toBeNull();
    expect(screen.getByTestId('market-skill-installed-null-version-skill')).toBeInTheDocument();

    fireEvent.click(installedRow);
    expect(onOpenSkill).toHaveBeenCalledWith('installed-skill');

    fireEvent.click(screen.getAllByRole('button', { name: 'settings.skillsHub.marketOpenDetails' })[0]);
    expect(onOpenSkill).toHaveBeenCalledTimes(2);
  });

  it('installs via the row button with { name, source } and shows the pending state', async () => {
    let resolveInstall: (value: unknown) => void = () => {};
    installMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInstall = resolve;
        })
    );
    renderPane();
    const install = await screen.findByTestId('btn-market-install-pdf');
    fireEvent.click(install);
    await waitFor(() => expect(installMock).toHaveBeenCalledWith({ name: 'pdf', source: 'anthropics-skills' }));
    const pending = screen.getByTestId('btn-market-install-pdf');
    expect(pending).toBeDisabled();
    expect(pending).toHaveAttribute('aria-busy', 'true');
    expect(pending).toHaveTextContent('settings.skillsHub.marketInstalling');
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
    });
  });

  it('updates via install again and confirms uninstall through Modal.confirm -> deleteSkill', async () => {
    listSkillMarketMock.mockResolvedValue(
      market({ items: [item({ installed: true, version: '2.0.0', installed_version: '1.0.0' })] })
    );
    renderPane();
    const update = await screen.findByTestId('btn-market-update-pdf');
    fireEvent.click(update);
    await waitFor(() => expect(installMock).toHaveBeenCalledWith({ name: 'pdf', source: 'anthropics-skills' }));

    fireEvent.click(screen.getByTestId('btn-market-uninstall-pdf'));
    expect(modalConfirmMock).toHaveBeenCalledTimes(1);
    const options = modalConfirmMock.mock.calls[0][0] as {
      title: string;
      content: string;
      okText: string;
      okButtonProps: { status: string };
      onOk: () => Promise<void>;
    };
    expect(options.title).toBe('settings.skillsHub.marketUninstallConfirmTitle');
    expect(options.content).toBe('settings.skillsHub.marketUninstallConfirmContent(name=pdf)');
    expect(options.okText).toBe('settings.skillsHub.marketUninstall');
    expect(options.okButtonProps.status).toBe('danger');
    await act(async () => {
      await options.onOk();
    });
    expect(deleteSkillMock).toHaveBeenCalledWith({ skill_name: 'pdf' });
  });

  it('shows the retry button with the mapped error tooltip after an install failure and retries on click', async () => {
    installMock
      .mockRejectedValueOnce(
        new BackendHttpError({
          method: 'POST',
          path: '/api/skills/market/install',
          status: 502,
          body: { code: 'SKILL_MARKET_FETCH_FAILED', error: 'fail' },
        })
      )
      .mockResolvedValueOnce({
        skill_name: 'pdf',
        source: 'anthropics-skills',
        source_url: '',
        source_path: '',
        has_scripts: false,
        overwritten: false,
        installed_at: 1,
      });
    renderPane();
    fireEvent.click(await screen.findByTestId('btn-market-install-pdf'));
    const retry = await screen.findByTestId('btn-market-retry-pdf');
    expect(retry).toHaveAttribute('aria-label', 'settings.skillsHub.marketErrorFetchFailed');
    expect(retry).toHaveTextContent('common.retry');
    expect(screen.queryByTestId('btn-market-install-pdf')).toBeNull();
    fireEvent.click(retry);
    await waitFor(() => expect(installMock).toHaveBeenCalledTimes(2));
  });

  it('shows the uninstalling overlay while deleteSkill is pending', async () => {
    let resolveDelete: () => void = () => {};
    deleteSkillMock.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveDelete = resolve;
        })
    );
    listSkillMarketMock.mockResolvedValue(market({ items: [item({ installed: true })] }));
    renderPane();
    fireEvent.click(await screen.findByTestId('btn-market-uninstall-pdf'));
    const options = modalConfirmMock.mock.calls[0][0] as { onOk: () => Promise<void> };
    let run: Promise<void> = Promise.resolve();
    act(() => {
      run = options.onOk();
    });
    const uninstalling = await screen.findByTestId('btn-market-uninstall-pdf');
    expect(uninstalling).toBeDisabled();
    expect(uninstalling).toHaveTextContent('settings.skillsHub.marketUninstalling');
    await act(async () => {
      resolveDelete();
      await run;
    });
  });

  it('renders the stale/warnings banner with raw warning lines and a retry that forces refresh', async () => {
    listSkillMarketMock.mockResolvedValue(
      market({
        stale: true,
        warnings: ['Anthropic Skills: using stale cache (refresh failed: timeout)', 'Trail of Bits Skills: timeout'],
      })
    );
    renderPane();
    const bar = await screen.findByTestId('market-warning-bar');
    expect(bar).toHaveTextContent('settings.skillsHub.marketStaleCached');
    const warnings = screen.getAllByTestId('market-warning-item');
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toHaveTextContent('Anthropic Skills: using stale cache (refresh failed: timeout)');
    expect(warnings[0]).toHaveAttribute('dir', 'auto');
    expect(warnings[0]).toHaveAttribute('lang', 'en');
    expect(warnings[0]).toHaveAttribute('title', 'Anthropic Skills: using stale cache (refresh failed: timeout)');

    fireEvent.click(screen.getByTestId('btn-market-warning-retry'));
    await waitFor(() => expect(listSkillMarketMock).toHaveBeenLastCalledWith({ refresh: true }));
  });

  it('hides the warning banner when stale is false and warnings are empty', async () => {
    renderPane();
    await screen.findByTestId('market-list');
    expect(screen.queryByTestId('market-warning-bar')).toBeNull();
  });

  it('renders the 503 error block with backend message, retry and URL import CTA', async () => {
    listSkillMarketMock
      .mockRejectedValueOnce(
        new BackendHttpError({
          method: 'GET',
          path: '/api/skills/market',
          status: 503,
          body: { code: 'SKILL_MARKET_UNAVAILABLE', error: 'no cached skills market catalog' },
        })
      )
      .mockResolvedValueOnce(market());
    const { onImportUrl } = renderPane();
    const errorBlock = await screen.findByTestId('market-error');
    expect(errorBlock).toHaveTextContent('settings.skillsHub.marketLoadError');
    expect(errorBlock).toHaveTextContent('settings.skillsHub.marketEmptyHint');
    expect(screen.getByTestId('market-error-detail')).toHaveTextContent('no cached skills market catalog');

    fireEvent.click(screen.getByTestId('btn-market-error-import-url'));
    expect(onImportUrl).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('btn-market-error-retry'));
    await waitFor(() => expect(screen.getByTestId('market-list')).toBeInTheDocument());
    expect(listSkillMarketMock).toHaveBeenLastCalledWith({ refresh: true });
  });

  it('shows loading on the error block retry button while retrying and ignores duplicate clicks', async () => {
    listSkillMarketMock.mockRejectedValueOnce(
      new BackendHttpError({
        method: 'GET',
        path: '/api/skills/market',
        status: 503,
        body: { code: 'SKILL_MARKET_UNAVAILABLE', error: 'no cache' },
      })
    );
    let resolveRetry: (value: SkillMarketListResponse) => void = () => {};
    listSkillMarketMock.mockImplementationOnce(
      () =>
        new Promise<SkillMarketListResponse>((resolve) => {
          resolveRetry = resolve;
        })
    );
    renderPane();
    const retry = await screen.findByTestId('btn-market-error-retry');
    fireEvent.click(retry);
    await waitFor(() => expect(retry.className).toMatch(/arco-btn-loading/));
    fireEvent.click(retry);
    expect(listSkillMarketMock).toHaveBeenCalledTimes(2);
    await act(async () => {
      resolveRetry(market());
    });
    await waitFor(() => expect(screen.getByTestId('market-list')).toBeInTheDocument());
  });

  it('renders the empty block (200, 0 items) with refresh and URL import CTAs', async () => {
    listSkillMarketMock.mockResolvedValue(market({ items: [] }));
    const { onImportUrl } = renderPane();
    const empty = await screen.findByTestId('market-empty');
    expect(empty).toHaveTextContent('settings.skillsHub.marketEmpty');
    expect(empty).toHaveTextContent('settings.skillsHub.marketEmptyHint');
    fireEvent.click(screen.getByTestId('btn-market-empty-import-url'));
    expect(onImportUrl).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('btn-market-empty-refresh'));
    await waitFor(() => expect(listSkillMarketMock).toHaveBeenLastCalledWith({ refresh: true }));
  });

  it('shows noSearchResults when the shared search query matches nothing', async () => {
    renderPane({ searchQuery: 'no-such-skill' });
    await screen.findByTestId('market-list');
    expect(screen.getByText('settings.skillsHub.noSearchResults')).toBeInTheDocument();
    expect(screen.queryByTestId('market-skill-row-pdf')).toBeNull();
  });

  it('reloads the catalog when reloadToken increments (after a URL import)', async () => {
    const { rerender } = renderPane({ reloadToken: 0 });
    await screen.findByTestId('market-list');
    expect(listSkillMarketMock).toHaveBeenCalledTimes(1);
    rerender(
      <SkillMarketPane
        searchQuery=''
        onOpenSkill={vi.fn()}
        onSkillsChanged={vi.fn()}
        onImportUrl={vi.fn()}
        reloadToken={1}
      />
    );
    await waitFor(() => expect(listSkillMarketMock).toHaveBeenCalledTimes(2));
  });
});
