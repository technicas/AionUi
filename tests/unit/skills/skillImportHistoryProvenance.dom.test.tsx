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
const openExternalUrlMock = vi.hoisted(() => vi.fn(async () => undefined));

const mocks = vi.hoisted(() => ({
  listAvailableSkills: vi.fn(),
  listSkillImportHistory: vi.fn(),
  getSkillImportLimits: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      listAvailableSkills: { invoke: mocks.listAvailableSkills },
      listSkillImportHistory: { invoke: mocks.listSkillImportHistory },
      getSkillImportLimits: { invoke: mocks.getSkillImportLimits },
      getSkillPaths: { invoke: vi.fn(async () => ({ user_skills_dir: '', builtin_skills_dir: '' })) },
      importSkills: { invoke: vi.fn() },
      deleteSkill: { invoke: vi.fn() },
    },
    dialog: { showOpen: { invoke: vi.fn() } },
  },
}));
vi.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/settings/skills/import-history', state: undefined }),
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: translateMock, i18n: i18nMock }) }));
vi.mock('@/renderer/utils/platform', () => ({ openExternalUrl: (...args: unknown[]) => openExternalUrlMock(...args) }));
vi.mock('@/renderer/services/i18n/format', () => ({ formatDateTime: () => '12-23 12:00' }));

import SkillsHubSettings from '@/renderer/pages/settings/SkillsSettings/SkillsHubSettings';

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listAvailableSkills.mockResolvedValue([]);
  mocks.getSkillImportLimits.mockResolvedValue({ max_file_bytes: 1024, max_total_bytes: 4096 });
});

afterEach(cleanup);

describe('SkillsHubSettings import history provenance (design §3.3 / S7)', () => {
  it('labels source_url records as third-party with the external link and source version', async () => {
    mocks.listSkillImportHistory.mockResolvedValue([
      {
        id: 'r1',
        operation_id: 'op-market',
        source_label: 'Anthropic Skills',
        source_name: 'demo-skill',
        skill_name: 'demo-skill',
        status: 'imported',
        source_url: 'https://github.com/anthropics/skills',
        source_ref: 'ref:anthropics/skills@main',
        source_version: '1.2.0',
        content_sha256: 'abc123',
        license: 'Apache-2.0',
        created_at: 1000,
      },
      {
        id: 'r2',
        operation_id: 'op-local',
        source_label: 'demo-pack.zip',
        source_name: 'local-skill',
        skill_name: 'local-skill',
        status: 'imported',
        created_at: 900,
      },
      {
        id: 'r3',
        operation_id: 'op-url-label',
        source_label: 'https://example.com/skill.zip',
        source_name: 'url-label-skill',
        skill_name: 'url-label-skill',
        status: 'imported',
        created_at: 800,
      },
    ]);
    render(<SkillsHubSettings withWrapper={false} />);

    const thirdPartyRecord = await screen.findByTestId('skill-import-history-record-Anthropic-Skills');
    expect(thirdPartyRecord).toHaveTextContent('Anthropic Skills');
    expect(thirdPartyRecord).toHaveTextContent('settings.skillsHub.skillSourceThirdParty');
    expect(thirdPartyRecord).toHaveTextContent('v1.2.0');
    const link = thirdPartyRecord.querySelector('a');
    expect(link).not.toBeNull();
    expect(link).toHaveAttribute('href', 'https://github.com/anthropics/skills');
    expect(link).toHaveAttribute('aria-label', 'settings.skillsHub.marketOpenSource');
    expect(link).toHaveTextContent('github.com/anthropics/skills');
    fireEvent.click(link as HTMLElement);
    expect(openExternalUrlMock).toHaveBeenCalledWith('https://github.com/anthropics/skills');

    // Local imports keep the existing look: no third-party chip / external link.
    const localRecord = screen.getByTestId('skill-import-history-record-demo-pack.zip');
    expect(localRecord).not.toHaveTextContent('settings.skillsHub.skillSourceThirdParty');
    expect(localRecord.querySelector('a')).toBeNull();

    // Defensive: an https-looking source_label is still treated as an external link.
    const urlLabelRecord = screen.getByTestId('skill-import-history-record-https---example.com-skill.zip');
    expect(urlLabelRecord).toHaveTextContent('settings.skillsHub.skillSourceThirdParty');
    // P5-1760 ⑤: an https-looking label is shown with the friendly title; the full
    // URL stays in the title attribute and the external link.
    expect(urlLabelRecord).toHaveTextContent('settings.skillsHub.importHistoryUrlSource');
    expect(urlLabelRecord.querySelector('span[title="https://example.com/skill.zip"]')).not.toBeNull();
    expect(urlLabelRecord.querySelector('a')).toHaveAttribute('href', 'https://example.com/skill.zip');
    await waitFor(() => expect(openExternalUrlMock).toHaveBeenCalledTimes(1));
  });

  it('falls back to the generic failed repair/description copy for URL import error codes', async () => {
    mocks.listSkillImportHistory.mockResolvedValue([
      {
        id: 'f1',
        operation_id: 'op-failed',
        source_label: 'Anthropic Skills',
        source_name: 'blocked-skill',
        status: 'failed',
        error_code: 'SKILL_IMPORT_URL_FORBIDDEN_TARGET',
        source_url: 'https://github.com/anthropics/skills',
        created_at: 1000,
      },
    ]);
    render(<SkillsHubSettings withWrapper={false} />);
    const record = await screen.findByTestId('skill-import-history-record-Anthropic-Skills');
    expect(record).toHaveTextContent('settings.skillsHub.importHistoryRepairFailed');
    expect(record).toHaveTextContent('settings.skillsHub.importHistoryFailedDescription');
    expect(screen.queryByText('settings.skillsHub.importHistoryRepairInvalidZip')).toBeNull();
  });
});
