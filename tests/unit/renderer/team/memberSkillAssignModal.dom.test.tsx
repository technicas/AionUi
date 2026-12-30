/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { TeamMemberSkill, TeamSkillCatalogEntry } from '@/common/types/team/teamTypes';

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
const flatten = (
  obj: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {}
): Record<string, string> => {
  for (const [key, value] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value))
      flatten(value as Record<string, unknown>, full, out);
    else out[full] = String(value);
  }
  return out;
};
const readLocale = (module: string): Record<string, string> =>
  flatten(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en-US', `${module}.json`), 'utf-8')) as Record<string, unknown>
  );
const TABLES: Record<string, Record<string, string>> = { team: readLocale('team'), common: readLocale('common') };

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      const [moduleName, ...rest] = key.split('.');
      const field = rest.join('.');
      const template =
        (options?.count === 1 ? TABLES[moduleName]?.[`${field}_one`] : undefined) ??
        TABLES[moduleName]?.[field] ??
        (options?.defaultValue as string) ??
        key;
      return template.replace(/\{\{(\w+)\}\}/g, (m, name: string) =>
        options?.[name] !== undefined ? String(options[name]) : m
      );
    },
  }),
}));

const messageMocks = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }));
vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return { ...actual, Message: messageMocks };
});

const listSkillsMock = vi.hoisted(() => vi.fn());
vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      listSkills: { invoke: (...args: unknown[]) => listSkillsMock(...args) },
    },
  },
}));

import MemberSkillAssignModal from '@/renderer/pages/team/skills/MemberSkillAssignModal';

const entry = (name: string, over: Partial<TeamSkillCatalogEntry> = {}): TeamSkillCatalogEntry => ({
  name,
  description: `${name} description`,
  ...over,
});

const baseCatalog: TeamSkillCatalogEntry[] = [
  entry('zeta', { description: 'Zeta tool' }),
  entry('alpha', { description: 'Alpha tool' }),
  entry('cron', { description: 'Run cron jobs' }),
  entry('pdf', { description: 'PDF toolkit' }),
  entry('auto-skill', { description: 'Auto injected', auto_inject: true }),
];

const baseMemberSkills: TeamMemberSkill[] = [
  { name: 'cron', source: 'team' },
  { name: 'pdf', source: 'assistant_default' },
  { name: 'xlsx', source: 'auto_inject' },
];

const httpError = (status: number, code: string, message = 'boom', details?: unknown): BackendHttpError =>
  new BackendHttpError({
    method: 'POST',
    path: '/api/teams/t1/agent-skills',
    status,
    body: { code, error: message, ...(details !== undefined ? { details } : {}) },
  });

const renderModal = (over: Partial<React.ComponentProps<typeof MemberSkillAssignModal>> = {}) => {
  const onAssigned = vi.fn(over.onAssigned ?? (async (_names: string[]) => undefined));
  const onClose = vi.fn();
  const onListUpdated = vi.fn();
  const utils = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
      <MemberSkillAssignModal
        teamId='t1'
        member={{ slot_id: 'w1', assistant_name: 'Worker' }}
        memberSkills={baseMemberSkills}
        {...over}
        onAssigned={onAssigned}
        onClose={onClose}
        onListUpdated={onListUpdated}
      />
    </SWRConfig>
  );
  return { ...utils, onAssigned, onClose, onListUpdated };
};

const optionCheckbox = (name: string): HTMLInputElement =>
  screen.getByTestId(`member-skill-assign-option-${name}`).querySelector('input[type="checkbox"]') as HTMLInputElement;

const waitForList = async (): Promise<HTMLElement> => {
  await screen.findByTestId('member-skill-assign-modal');
  return screen.findByTestId('member-skill-assign-list');
};

beforeEach(() => {
  vi.clearAllMocks();
  listSkillsMock.mockReset().mockResolvedValue({ skills: baseCatalog });
  localStorage.clear();
});

afterEach(() => cleanup());

describe('MemberSkillAssignModal', () => {
  it('lists assignable skills excluding owned names and auto-inject entries, sorted by name', async () => {
    renderModal();
    const list = await waitForList();
    const options = [...list.querySelectorAll('[data-testid^="member-skill-assign-option-"]')].map((el) =>
      el.getAttribute('data-testid')
    );
    expect(options).toEqual(['member-skill-assign-option-alpha', 'member-skill-assign-option-zeta']);
    expect(screen.getByText('Add skills to Worker')).toBeInTheDocument();
    expect(screen.getByTestId('member-skill-assign-selected').textContent).toBe('0 selected');
    expect(screen.getByTestId('member-skill-assign-confirm').disabled).toBe(true);
  });

  it('filters by name and description and shows the search-empty state', async () => {
    renderModal();
    await waitForList();
    const search = screen.getByPlaceholderText('Search skills');

    fireEvent.change(search, { target: { value: 'zeta' } });
    expect(screen.getByTestId('member-skill-assign-option-zeta')).toBeInTheDocument();
    expect(screen.queryByTestId('member-skill-assign-option-alpha')).toBeNull();

    fireEvent.change(search, { target: { value: 'Alpha tool' } });
    expect(screen.getByTestId('member-skill-assign-option-alpha')).toBeInTheDocument();
    expect(screen.queryByTestId('member-skill-assign-option-zeta')).toBeNull();

    fireEvent.change(search, { target: { value: 'no-such-skill' } });
    expect(screen.getByTestId('member-skill-assign-search-empty').textContent).toBe('No matching skills');
  });

  it('lets the user pick skills, confirms with the selected names, toasts and closes', async () => {
    const { onAssigned, onClose } = renderModal();
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    fireEvent.click(optionCheckbox('zeta'));
    expect(screen.getByTestId('member-skill-assign-selected').textContent).toBe('2 selected');
    const confirm = screen.getByTestId('member-skill-assign-confirm');
    expect(confirm.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(confirm);
    });
    await waitFor(() => expect(onAssigned).toHaveBeenCalledWith(['alpha', 'zeta']));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(messageMocks.success).toHaveBeenCalledWith('Added 2 skills; they take effect next turn');
  });

  it('uses the singular success copy for a single skill', async () => {
    const { onAssigned, onClose } = renderModal();
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    await waitFor(() => expect(onAssigned).toHaveBeenCalledWith(['alpha']));
    expect(messageMocks.success).toHaveBeenCalledWith('Added 1 skill; it takes effect next turn');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('caps a single assignment at 20 skills and disables the remaining unchecked boxes', async () => {
    listSkillsMock.mockResolvedValue({
      skills: Array.from({ length: 22 }, (_, i) => entry(`skill-${String(i).padStart(2, '0')}`)),
    });
    renderModal({ memberSkills: [] });
    await waitForList();
    for (let i = 0; i < 20; i += 1) {
      fireEvent.click(optionCheckbox(`skill-${String(i).padStart(2, '0')}`));
    }
    expect(screen.getByTestId('member-skill-assign-selected').textContent).toBe('20 selected');
    expect(screen.getByTestId('member-skill-assign-limit').textContent).toBe('Up to 20 skills per request');
    expect(optionCheckbox('skill-20').disabled).toBe(true);
    expect(optionCheckbox('skill-21').disabled).toBe(true);
    expect(optionCheckbox('skill-00').disabled).toBe(false);
  });

  it('disables confirm/cancel while submitting and ignores a second confirm click', async () => {
    let resolveAssign!: () => void;
    const onAssigned = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveAssign = resolve;
        })
    );
    const { onClose } = renderModal({ onAssigned });
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    const confirm = screen.getByTestId('member-skill-assign-confirm');
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(onAssigned).toHaveBeenCalledTimes(1);
    expect(confirm.disabled).toBe(true);
    expect(screen.getByTestId('member-skill-assign-cancel').disabled).toBe(true);

    await act(async () => {
      resolveAssign();
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('shows the generic failure with a retry that resends the same add', async () => {
    const { onAssigned, onClose } = renderModal();
    onAssigned.mockRejectedValueOnce(httpError(500, 'INTERNAL', 'boom'));
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    const error = await screen.findByTestId('member-skill-assign-error');
    expect(error.textContent).toContain('Failed to add skills. Please retry.');
    expect(error.getAttribute('role')).toBe('alert');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('member-skill-assign-modal')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-retry'));
    });
    await waitFor(() => expect(onAssigned).toHaveBeenCalledTimes(2));
    expect(onAssigned).toHaveBeenNthCalledWith(2, ['alpha']);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('maps 403 to the owner-only message without a retry action', async () => {
    const { onAssigned, onClose } = renderModal();
    onAssigned.mockRejectedValueOnce(httpError(403, 'FORBIDDEN'));
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    const error = await screen.findByTestId('member-skill-assign-error');
    expect(error.textContent).toContain('Only the team owner can assign skills to this member');
    expect(screen.queryByTestId('member-skill-assign-retry')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('maps the backend 20-skill limit 400 to the limit message', async () => {
    const { onAssigned } = renderModal();
    onAssigned.mockRejectedValueOnce(httpError(400, '', 'at most 20 skills are allowed per add/remove list'));
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    expect((await screen.findByTestId('member-skill-assign-error')).textContent).toContain(
      'Up to 20 skills per request'
    );
    expect(screen.queryByTestId('member-skill-assign-retry')).toBeNull();
  });

  it('maps 422 TEAM_SKILL_UNKNOWN to the unavailable message, refreshes the catalog and keeps the selection', async () => {
    const { onAssigned, onClose } = renderModal();
    onAssigned.mockRejectedValueOnce(
      httpError(422, 'TEAM_SKILL_UNKNOWN', 'unknown', { unknown_skills: ['alpha'], available_skills: ['zeta'] })
    );
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    const callsBefore = listSkillsMock.mock.calls.length;
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    expect((await screen.findByTestId('member-skill-assign-error')).textContent).toContain(
      'Some skills are no longer available. Refresh and try again.'
    );
    await waitFor(() => expect(listSkillsMock.mock.calls.length).toBeGreaterThan(callsBefore));
    expect(screen.getByTestId('member-skill-assign-selected').textContent).toBe('1 selected');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes and refreshes on 404 (stale member) with an info toast', async () => {
    const { onAssigned, onClose, onListUpdated } = renderModal();
    onAssigned.mockRejectedValueOnce(httpError(404, 'NOT_FOUND'));
    await waitForList();
    fireEvent.click(optionCheckbox('alpha'));
    await act(async () => {
      fireEvent.click(screen.getByTestId('member-skill-assign-confirm'));
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(messageMocks.info).toHaveBeenCalledWith('Member skills updated');
    expect(onListUpdated).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('member-skill-assign-error')).toBeNull();
  });

  it('shows the empty-catalog state when the catalog has no entries', async () => {
    listSkillsMock.mockResolvedValue({ skills: [] });
    renderModal({ memberSkills: [] });
    await screen.findByTestId('member-skill-assign-modal');
    expect((await screen.findByTestId('member-skill-assign-empty')).textContent).toBe('No skills available to assign');
  });

  it('shows the all-owned state when every available skill is already on the member', async () => {
    renderModal({
      memberSkills: [
        { name: 'cron', source: 'team' },
        { name: 'pdf', source: 'assistant_default' },
        { name: 'alpha', source: 'team' },
        { name: 'zeta', source: 'team' },
      ],
    });
    await screen.findByTestId('member-skill-assign-modal');
    expect((await screen.findByTestId('member-skill-assign-empty')).textContent).toBe(
      'This member already has every available skill'
    );
  });

  it('shows the catalog load error with a retry that reloads the catalog', async () => {
    listSkillsMock.mockRejectedValueOnce(new Error('catalog down')).mockResolvedValueOnce({ skills: baseCatalog });
    renderModal();
    const error = await screen.findByTestId('member-skill-assign-load-error');
    expect(error.textContent).toContain('Failed to load skills');
    fireEvent.click(screen.getByTestId('member-skill-assign-load-retry'));
    await waitFor(() => expect(screen.getByTestId('member-skill-assign-list')).toBeInTheDocument());
  });

  it('closes through cancel without calling the assignment API', async () => {
    const { onAssigned, onClose } = renderModal();
    await waitForList();
    fireEvent.click(screen.getByTestId('member-skill-assign-cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onAssigned).not.toHaveBeenCalled();
  });
});
