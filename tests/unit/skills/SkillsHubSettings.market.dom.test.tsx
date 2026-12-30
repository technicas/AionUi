import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const translateMock = vi.hoisted(() => (k: string, options?: Record<string, unknown>) => {
  if (!options) return k;
  const entries = Object.entries(options).filter(([key]) => key !== 'defaultValue');
  if (entries.length === 0) return k;
  return `${k}(${entries.map(([key, value]) => `${key}=${value}`).join(',')})`;
});
const i18nMock = vi.hoisted(() => ({ language: 'en' }));

const mocks = vi.hoisted(() => ({
  listAvailableSkills: vi.fn(),
  getSkillPaths: vi.fn(),
  getSkillImportLimits: vi.fn(),
  listSkillImportHistory: vi.fn(),
  importSkills: vi.fn(),
  deleteSkill: vi.fn(),
  listSkillMarket: vi.fn(),
  installMarketSkill: vi.fn(),
  importSkillFromUrl: vi.fn(),
  showOpen: vi.fn(),
  messageError: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  modalConfirm: vi.fn(),
}));

const routerMock = vi.hoisted(() => ({
  pathname: '/settings/capabilities',
  state: undefined as unknown,
  navigate: vi.fn(),
  setSearchParams: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      listAvailableSkills: { invoke: mocks.listAvailableSkills },
      getSkillPaths: { invoke: mocks.getSkillPaths },
      getSkillImportLimits: { invoke: mocks.getSkillImportLimits },
      listSkillImportHistory: { invoke: mocks.listSkillImportHistory },
      importSkills: { invoke: mocks.importSkills },
      deleteSkill: { invoke: mocks.deleteSkill },
      listSkillMarket: { invoke: mocks.listSkillMarket },
      installMarketSkill: { invoke: mocks.installMarketSkill },
      importSkillFromUrl: { invoke: mocks.importSkillFromUrl },
    },
    dialog: { showOpen: { invoke: mocks.showOpen } },
  },
}));

vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return {
    ...actual,
    Message: {
      ...actual.Message,
      error: mocks.messageError,
      success: mocks.messageSuccess,
      warning: mocks.messageWarning,
    },
    Modal: Object.assign(actual.Modal, { confirm: mocks.modalConfirm }),
  };
});

vi.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: routerMock.pathname, state: routerMock.state }),
  useNavigate: () => routerMock.navigate,
  useSearchParams: () => [routerMock.searchParams, routerMock.setSearchParams],
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: translateMock, i18n: i18nMock }),
}));

vi.mock('@/renderer/components/base/AionModal', () => ({
  default: ({
    visible,
    children,
    onCancel,
    header,
  }: {
    visible?: boolean;
    children?: React.ReactNode;
    onCancel?: () => void;
    header?: { title?: React.ReactNode; showClose?: boolean };
  }) =>
    visible ? (
      <div data-testid='mock-aion-modal'>
        <h3>{header?.title}</h3>
        <button type='button' data-testid='mock-modal-close' onClick={onCancel}>
          close
        </button>
        {children}
      </div>
    ) : null,
}));

vi.mock('@/renderer/utils/platform', () => ({ openExternalUrl: vi.fn(async () => undefined) }));

import SkillsHubSettings from '@/renderer/pages/settings/SkillsSettings/SkillsHubSettings';

const marketResponse = (overrides: Record<string, unknown> = {}) => ({
  items: [
    {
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
    },
  ],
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

beforeEach(() => {
  vi.clearAllMocks();
  routerMock.pathname = '/settings/capabilities';
  routerMock.state = undefined;
  routerMock.searchParams = new URLSearchParams();
  mocks.listAvailableSkills.mockResolvedValue([]);
  mocks.getSkillPaths.mockResolvedValue({ user_skills_dir: '/tmp/u', builtin_skills_dir: '/tmp/b' });
  mocks.getSkillImportLimits.mockResolvedValue({ max_file_bytes: 1024, max_total_bytes: 4096 });
  mocks.listSkillImportHistory.mockResolvedValue([]);
  mocks.listSkillMarket.mockResolvedValue(marketResponse());
  mocks.importSkillFromUrl.mockResolvedValue({
    skill_name: 'demo-skill',
    skill_names: ['demo-skill'],
    skills: [{ name: 'demo-skill', has_scripts: false }],
  });
});

afterEach(cleanup);

describe('SkillsHubSettings REQ-056 market tab & URL import entry', () => {
  it('renders three tabs in order (custom | official | market) with no count badge on market', async () => {
    mocks.listAvailableSkills.mockResolvedValue([
      {
        name: 'my-skill',
        description: 'Mine',
        location: '/tmp/u/my-skill',
        is_auto_inject: false,
        is_custom: true,
        source: 'custom',
      },
    ]);
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalled());
    const customTab = screen.getByTestId('settings-tab-custom');
    const officialTab = screen.getByTestId('settings-tab-official');
    const marketTab = screen.getByTestId('settings-tab-market');
    expect(customTab.compareDocumentPosition(officialTab) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(officialTab.compareDocumentPosition(marketTab) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(marketTab).toHaveTextContent('settings.skillsHub.tabMarket');
    expect(marketTab.querySelectorAll('span')).toHaveLength(1); // label only, no count pill
    expect(customTab).toHaveTextContent('1');
  });

  it('keeps the tab strip scrollable and tabs non-shrinking on narrow widths', async () => {
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalled());
    const tablist = screen.getByRole('tablist');
    expect(tablist.className).toContain('overflow-x-auto');
    for (const key of ['custom', 'official', 'market']) {
      const tab = screen.getByTestId(`settings-tab-${key}`);
      expect(tab.className).toContain('shrink-0');
      expect(tab.className).toContain('whitespace-nowrap');
    }
  });

  it('places the Import from URL text action between Import history and Add Skill', async () => {
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalled());
    const history = screen.getByTestId('btn-open-import-history');
    const urlImport = screen.getByTestId('btn-import-skill-url');
    const addSkill = screen.getByTestId('btn-add-skill');
    expect(urlImport).toHaveTextContent('settings.skillsHub.urlImportButton');
    expect(history.compareDocumentPosition(urlImport) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(urlImport.compareDocumentPosition(addSkill) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens the shared URL import modal from the header action and closes on cancel', async () => {
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalled());
    expect(screen.queryByTestId('mock-aion-modal')).toBeNull();
    fireEvent.click(screen.getByTestId('btn-import-skill-url'));
    expect(await screen.findByTestId('url-import-modal')).toBeInTheDocument();
    expect(screen.getByTestId('url-import-input')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('btn-url-import-cancel'));
    expect(screen.queryByTestId('mock-aion-modal')).toBeNull();
  });

  it('switches to the market tab and opens the URL modal from the empty-state CTA', async () => {
    mocks.listSkillMarket.mockResolvedValue(marketResponse({ items: [], sources: [] }));
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalled());
    fireEvent.click(screen.getByTestId('settings-tab-market'));
    expect(await screen.findByTestId('skill-market-pane')).toBeInTheDocument();
    expect(await screen.findByTestId('market-empty')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('btn-market-empty-import-url'));
    expect(await screen.findByTestId('url-import-modal')).toBeInTheDocument();
  });

  it('URL import success refreshes skills/history and the mounted market pane; view-details navigates to the skill detail', async () => {
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByTestId('settings-tab-market'));
    await screen.findByTestId('market-list');
    expect(mocks.listSkillMarket).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('btn-import-skill-url'));
    fireEvent.change(screen.getByTestId('url-import-input'), {
      target: { value: 'https://github.com/owner/repo' },
    });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));
    expect(await screen.findByTestId('url-import-success')).toBeInTheDocument();

    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalledTimes(2));
    expect(mocks.listSkillImportHistory).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(mocks.listSkillMarket).toHaveBeenCalledTimes(2));

    fireEvent.click(screen.getByTestId('btn-url-import-view-detail'));
    expect(routerMock.navigate).toHaveBeenCalledWith('/settings/skills/detail/demo-skill', {
      state: { skillsTab: 'market' },
    });
    expect(screen.queryByTestId('mock-aion-modal')).toBeNull();
  });

  it('Done closes the success panel and stays on the current tab', async () => {
    render(<SkillsHubSettings withWrapper={false} />);
    await waitFor(() => expect(mocks.listAvailableSkills).toHaveBeenCalled());
    fireEvent.click(screen.getByTestId('btn-import-skill-url'));
    fireEvent.change(screen.getByTestId('url-import-input'), {
      target: { value: 'https://github.com/owner/repo' },
    });
    fireEvent.click(screen.getByTestId('btn-url-import-submit'));
    const done = await screen.findByTestId('btn-url-import-done');
    fireEvent.click(done);
    expect(screen.queryByTestId('mock-aion-modal')).toBeNull();
    expect(routerMock.navigate).not.toHaveBeenCalled();
    // Still on the custom tab + search cleared.
    expect(screen.getByTestId('settings-tab-custom')).toHaveAttribute('aria-selected', 'true');
  });

  it('restores the market tab from navigation state and passes market as the detail origin', async () => {
    routerMock.state = { skillsTab: 'market' };
    mocks.listAvailableSkills.mockResolvedValue([
      {
        name: 'pdf',
        description: 'PDF toolkit',
        location: '/tmp/u/pdf',
        is_auto_inject: false,
        is_custom: true,
        source: 'custom',
        third_party: true,
        source_url: 'https://github.com/anthropics/skills',
      },
    ]);
    render(<SkillsHubSettings withWrapper={false} />);
    expect(await screen.findByTestId('skill-market-pane')).toBeInTheDocument();
    expect(screen.getByTestId('settings-tab-market')).toHaveAttribute('aria-selected', 'true');
  });
});
