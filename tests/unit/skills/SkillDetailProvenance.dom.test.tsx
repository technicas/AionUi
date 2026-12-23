import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SWRConfig } from 'swr';

const translateMock = vi.hoisted(() => (k: string, options?: Record<string, unknown>) => {
  if (!options) return k;
  const entries = Object.entries(options).filter(([key]) => key !== 'defaultValue');
  if (entries.length === 0) return k;
  return `${k}(${entries.map(([key, value]) => `${key}=${value}`).join(',')})`;
});
const i18nMock = vi.hoisted(() => ({ language: 'en' }));
const openExternalUrlMock = vi.hoisted(() => vi.fn(async () => undefined));

const mocks = vi.hoisted(() => ({
  listAvailableSkills: vi.fn(),
  assistantsList: vi.fn(),
  navigate: vi.fn(),
  params: { skillName: 'demo-skill' },
  locationState: { skillsTab: 'custom' } as { skillsTab?: string },
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      listAvailableSkills: { invoke: mocks.listAvailableSkills },
      listSkillFiles: { invoke: vi.fn(async () => []) },
      readSkillFile: { invoke: vi.fn(async () => '') },
    },
    assistants: {
      list: { invoke: mocks.assistantsList },
      update: { invoke: vi.fn(async () => ({})) },
    },
  },
}));
vi.mock('@/renderer/hooks/assistant/useTalkToButler', () => ({ useTalkToButler: () => vi.fn() }));
vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useParams: () => mocks.params,
  useLocation: () => ({
    pathname: `/settings/skills/detail/${mocks.params.skillName}`,
    state: mocks.locationState,
  }),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: translateMock, i18n: i18nMock }) }));
vi.mock('@/renderer/pages/settings/components/SettingsPageWrapper', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/renderer/pages/settings/SkillsSettings/SkillFileBrowser', () => ({
  default: () => <div data-testid='skill-file-browser' />,
}));
vi.mock('@/renderer/utils/platform', () => ({ openExternalUrl: (...args: unknown[]) => openExternalUrlMock(...args) }));

import SkillDetailPage from '@/renderer/pages/settings/SkillsSettings/SkillDetailPage';

const skill = (overrides: Record<string, unknown> = {}) => ({
  name: 'demo-skill',
  description: 'A demo skill.',
  location: '/tmp/skills/demo-skill',
  is_auto_inject: false,
  is_custom: true,
  source: 'custom',
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.params.skillName = 'demo-skill';
  mocks.locationState = { skillsTab: 'custom' };
  mocks.assistantsList.mockResolvedValue([]);
  mocks.listAvailableSkills.mockResolvedValue([
    skill({
      third_party: true,
      source_url: 'https://github.com/anthropics/skills',
      source_version: '1.2.0',
      has_scripts: true,
      license: 'MIT',
      content_sha256: 'abcdef1234567890',
    }),
  ]);
});

afterEach(cleanup);

const renderDetail = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <SkillDetailPage />
    </SWRConfig>
  );

describe('SkillDetailPage REQ-056 provenance & safety hints', () => {
  it('shows Third-party chip, version, script badge, source link and warning for a third-party skill', async () => {
    renderDetail();
    await waitFor(() => expect(screen.getByTestId('skill-detail-info')).toBeInTheDocument());

    expect(screen.getByTestId('skill-detail-source-chip')).toHaveTextContent(
      'settings.skillsHub.skillSourceThirdParty'
    );
    expect(screen.getByTestId('skill-detail-version')).toHaveTextContent('v1.2.0');
    const scriptBadge = screen.getByTestId('skill-detail-script-badge');
    expect(scriptBadge).toHaveTextContent('settings.skillsHub.marketScriptBadge');
    expect(scriptBadge).toHaveAttribute('title', 'settings.skillsHub.marketScriptBadgeTitle');

    const sourceRow = screen.getByTestId('skill-detail-source-row');
    expect(sourceRow).toHaveTextContent('settings.skillsHub.skillSourceLabel');
    expect(sourceRow).toHaveTextContent('MIT');
    expect(sourceRow).toHaveAttribute('title', 'https://github.com/anthropics/skills\nabcdef123456');
    const link = sourceRow.querySelector('a');
    expect(link).toHaveAttribute('href', 'https://github.com/anthropics/skills');
    expect(link).toHaveAttribute('aria-label', 'settings.skillsHub.marketOpenSource');
    fireEvent.click(link as HTMLElement);
    expect(openExternalUrlMock).toHaveBeenCalledWith('https://github.com/anthropics/skills');

    expect(screen.getByTestId('skill-detail-third-party-warning')).toHaveTextContent(
      'settings.skillsHub.thirdPartyWarning'
    );
  });

  it('shows Local chip and no source row / warning / script badge for a local custom skill', async () => {
    mocks.listAvailableSkills.mockResolvedValue([
      skill({ source_url: undefined, third_party: false, has_scripts: false }),
    ]);
    renderDetail();
    await waitFor(() => expect(screen.getByTestId('skill-detail-info')).toBeInTheDocument());
    expect(screen.getByTestId('skill-detail-source-chip')).toHaveTextContent('settings.skillsHub.skillSourceLocal');
    expect(screen.queryByTestId('skill-detail-source-row')).toBeNull();
    expect(screen.queryByTestId('skill-detail-third-party-warning')).toBeNull();
    expect(screen.queryByTestId('skill-detail-script-badge')).toBeNull();
    expect(screen.queryByTestId('skill-detail-version')).toBeNull();
  });

  it('treats source_url alone as third-party (no source_type in the contract)', async () => {
    mocks.listAvailableSkills.mockResolvedValue([
      skill({ third_party: false, source_url: 'https://github.com/owner/repo', has_scripts: false }),
    ]);
    renderDetail();
    await waitFor(() =>
      expect(screen.getByTestId('skill-detail-source-chip')).toHaveTextContent(
        'settings.skillsHub.skillSourceThirdParty'
      )
    );
    expect(screen.getByTestId('skill-detail-source-row')).toBeInTheDocument();
    expect(screen.getByTestId('skill-detail-third-party-warning')).toBeInTheDocument();
  });

  it('shows the warning for third_party without a source_url but omits the source row', async () => {
    mocks.listAvailableSkills.mockResolvedValue([skill({ third_party: true, source_url: undefined })]);
    renderDetail();
    await waitFor(() => expect(screen.getByTestId('skill-detail-info')).toBeInTheDocument());
    expect(screen.queryByTestId('skill-detail-source-row')).toBeNull();
    expect(screen.getByTestId('skill-detail-third-party-warning')).toBeInTheDocument();
  });

  it('shows the Built-in chip for builtin skills with no third-party warning', async () => {
    mocks.listAvailableSkills.mockResolvedValue([
      skill({ source: 'builtin', is_custom: false, is_auto_inject: false }),
    ]);
    renderDetail();
    await waitFor(() => expect(screen.getByTestId('skill-detail-info')).toBeInTheDocument());
    expect(screen.getByTestId('skill-detail-source-chip')).toHaveTextContent('settings.skillsHub.skillSourceBuiltin');
    expect(screen.queryByTestId('skill-detail-third-party-warning')).toBeNull();
  });

  it('back button restores the market tab when opened from the market', async () => {
    mocks.locationState = { skillsTab: 'market' };
    renderDetail();
    await waitFor(() => expect(screen.getByTestId('btn-back-skill-detail')).toBeInTheDocument());
    fireEvent.click(screen.getByTestId('btn-back-skill-detail'));
    expect(mocks.navigate).toHaveBeenCalledWith('/settings/skills', { state: { skillsTab: 'market' } });
  });
});
