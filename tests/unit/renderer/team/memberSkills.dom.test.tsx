/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TeamAssistant, TeamMemberSkill } from '@/common/types/team/teamTypes';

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

vi.mock('@/renderer/pages/team/components/AgentStatusBadge', () => ({
  default: ({ testId }: { testId: string }) => <span data-testid={testId} />,
}));
vi.mock('@/renderer/pages/team/components/TeamAgentIdentity', () => ({
  default: ({
    assistant_name,
    nameTestId,
    nameNode,
  }: {
    assistant_name: string;
    nameTestId?: string;
    nameNode?: React.ReactNode;
  }) => <span data-testid={nameTestId}>{nameNode ?? assistant_name}</span>,
}));
vi.mock('@/renderer/pages/team/components/memberPicker/TeamAddMemberPopover', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import { BackendHttpError } from '@/common/adapter/httpBridge';
import MemberSkillsChip from '@/renderer/pages/team/skills/MemberSkillsChip';
import TeamMembersPanel from '@/renderer/pages/team/components/TeamMembersPanel';
import TeamTabs from '@/renderer/pages/team/components/TeamTabs';
import { TeamTabsProvider } from '@/renderer/pages/team/hooks/TeamTabsContext';

const httpError = (status: number, code: string) =>
  new BackendHttpError({ method: 'POST', path: '/x', status, body: { code, error: 'boom' } });

const skills: TeamMemberSkill[] = [
  { name: 'cron', source: 'team' },
  { name: 'again', source: 'team' },
  { name: 'pdf', source: 'assistant_default' },
  { name: 'xlsx', source: 'auto_inject' },
];

const renderChip = (props: Partial<React.ComponentProps<typeof MemberSkillsChip>> = {}) => {
  const onRemoveSkill = vi.fn(props.onRemoveSkill ?? (async () => undefined));
  const utils = render(
    <MemberSkillsChip memberName='Worker' skills={skills} canManage onRemoveSkill={onRemoveSkill} {...props} />
  );
  return { ...utils, onRemoveSkill };
};

const clickPopconfirmOk = async () => {
  await waitFor(() => expect(document.querySelector('.arco-popconfirm')).not.toBeNull());
  const buttons = [...document.querySelectorAll('.arco-popconfirm button')] as HTMLButtonElement[];
  const ok = buttons.find((b) => b.className.includes('arco-btn-primary')) ?? buttons[buttons.length - 1];
  fireEvent.click(ok);
};

beforeEach(() => {
  messageMocks.success.mockClear();
  messageMocks.info.mockClear();
  messageMocks.error.mockClear();
  localStorage.clear();
});

afterEach(() => cleanup());

describe('MemberSkillsChip', () => {
  it('renders nothing when skills is undefined (unknown / old backend)', () => {
    const { container } = renderChip({ skills: undefined });
    expect(container.firstChild).toBeNull();
  });

  it('renders `Skills 0` for an empty array and an empty popover state', () => {
    renderChip({ skills: [] });
    const trigger = screen.getByTestId('member-skills-chip');
    expect(trigger.textContent).toContain('Skills');
    expect(trigger.textContent).toContain('0');
    expect(trigger.getAttribute('aria-label')).toBe('View skills of Worker (0)');
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('member-skills-empty').textContent).toBe('This member has no skills yet');
    expect(screen.getByTestId('member-skills-popover').getAttribute('role')).toBe('dialog');
    expect(screen.getByTestId('member-skills-popover').getAttribute('aria-modal')).toBe('false');
  });

  it('groups team-assigned and assistant-default skills and explains why assistant skills are read-only', () => {
    renderChip({ catalog: [{ name: 'cron', description: 'Run scheduled jobs' }] });
    const trigger = screen.getByTestId('member-skills-chip');
    expect(trigger.getAttribute('aria-label')).toBe('View skills of Worker (4, 2 team-assigned)');
    expect(trigger.textContent).toContain('4');
    fireEvent.click(trigger);

    expect(screen.getByTestId('member-skills-group-team').textContent).toContain('Team-assigned');
    expect(screen.getByTestId('member-skills-group-assistant').textContent).toContain('Assistant default');
    expect(screen.getByTestId('member-skill-chip-cron').getAttribute('title')).toContain('Run scheduled jobs');
    expect(screen.getByTestId('member-skill-remove-cron')).toBeInTheDocument();
    expect(screen.getByTestId('member-skill-remove-again')).toBeInTheDocument();
    expect(screen.queryByTestId('member-skill-remove-pdf')).toBeNull();
    expect(screen.queryByTestId('member-skill-remove-xlsx')).toBeNull();
    expect(screen.getByTestId('member-skills-popover').textContent).toContain('“Assistant default” includes');
    expect(screen.getByTestId('member-skills-popover').textContent).toContain(
      "Skill changes take effect from the member's next turn."
    );
  });

  it('hides remove controls and shows the no-permission hint when the viewer cannot manage', () => {
    renderChip({ canManage: false });
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    expect(screen.queryByTestId('member-skill-remove-cron')).toBeNull();
    expect(screen.getByTestId('member-skills-popover').textContent).toContain(
      'Only the Lead or team creator can remove this skill'
    );
  });

  it('shows the add-skills button only when canManage and onAddSkill are provided and closes the popover before calling it', () => {
    const onAddSkill = vi.fn();
    renderChip({ onAddSkill });
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    const add = screen.getByTestId('member-skills-add');
    expect(add.textContent).toBe('Add skills');
    fireEvent.click(add);
    expect(onAddSkill).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('member-skills-popover')).toBeNull();
    expect(screen.getByTestId('member-skills-chip').getAttribute('aria-expanded')).toBe('false');
  });

  it('hides the add-skills button without onAddSkill or when the viewer cannot manage', () => {
    renderChip();
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    expect(screen.queryByTestId('member-skills-add')).toBeNull();
    cleanup();
    renderChip({ onAddSkill: vi.fn(), canManage: false });
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    expect(screen.queryByTestId('member-skills-add')).toBeNull();
  });

  it('removes a team skill through Popconfirm and shows a next-turn toast', async () => {
    const { onRemoveSkill } = renderChip();
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skill-remove-cron'));
    await waitFor(() => expect(document.querySelector('.arco-popconfirm')).not.toBeNull());
    const pop = document.querySelector('.arco-popconfirm') as HTMLElement;
    expect(pop.textContent).toContain('Remove team skill cron?');
    expect(pop.textContent).toContain("Takes effect from the member's next turn");

    await clickPopconfirmOk();
    await waitFor(() => expect(onRemoveSkill).toHaveBeenCalledWith('cron'));
    expect(messageMocks.success).toHaveBeenCalledWith('Removed team skill cron; it takes effect next turn');
  });

  it('shows an inline error with retry on failure, and no retry on 403', async () => {
    const onRemoveSkill = vi
      .fn()
      .mockRejectedValueOnce(httpError(500, 'INTERNAL'))
      .mockRejectedValueOnce(httpError(403, 'FORBIDDEN'));
    renderChip({ onRemoveSkill });
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skill-remove-cron'));
    await clickPopconfirmOk();
    expect(await screen.findByTestId('member-skills-error')).toHaveTextContent('Failed to remove the skill');
    fireEvent.click(screen.getByTestId('member-skills-retry'));
    await waitFor(() => expect(onRemoveSkill).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.getByTestId('member-skills-error').textContent).toContain(
        'Only the Lead or team creator can remove this skill'
      )
    );
    expect(screen.queryByTestId('member-skills-retry')).toBeNull();
  });

  it('maps stale 409 to an info refresh and calls onListUpdated', async () => {
    const onListUpdated = vi.fn();
    renderChip({ onRemoveSkill: vi.fn().mockRejectedValue(httpError(409, 'CONFLICT')), onListUpdated });
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    fireEvent.click(screen.getByTestId('member-skill-remove-cron'));
    await clickPopconfirmOk();
    await waitFor(() => expect(onListUpdated).toHaveBeenCalledTimes(1));
    expect(messageMocks.info).toHaveBeenCalledWith('Member skills updated');
  });

  it('renders loading and load-failed states', () => {
    const { rerender } = renderChip({ loading: true });
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    expect(screen.getByTestId('member-skills-popover').textContent).toContain('Loading skills');
    const onRetry = vi.fn();
    rerender(<MemberSkillsChip memberName='Worker' skills={[]} canManage loadFailed onRetry={onRetry} />);
    const error = screen.getByTestId('member-skills-error');
    expect(error.textContent).toContain('Failed to load skills');
    fireEvent.click(error.querySelector('button') as HTMLButtonElement);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape and restores focus to the trigger', async () => {
    renderChip();
    const trigger = screen.getByTestId('member-skills-chip');
    fireEvent.click(trigger);
    const popover = screen.getByTestId('member-skills-popover');
    fireEvent.keyDown(popover, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('member-skills-popover')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('closes on outside pointerdown', async () => {
    renderChip();
    fireEvent.click(screen.getByTestId('member-skills-chip'));
    expect(screen.getByTestId('member-skills-popover')).toBeInTheDocument();
    act(() => {
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });
    await waitFor(() => expect(screen.queryByTestId('member-skills-popover')).toBeNull());
  });
});

// ── TeamMembersPanel indicators ────────────────────────────────────────────

const assistant = (slot: string, name: string, role: 'leader' | 'teammate' = 'teammate'): TeamAssistant => ({
  slot_id: slot,
  conversation_id: `${slot}-conv`,
  role,
  assistant_backend: 'claude',
  assistant_name: name,
  status: 'idle',
  context_reset: { supported: true, availability: 'ready' },
});

const renderMembersPanel = (over: Partial<React.ComponentProps<typeof TeamMembersPanel>> = {}) => {
  const anchor = document.createElement('button');
  document.body.appendChild(anchor);
  const onOpenSkillRequests = vi.fn();
  const onClose = vi.fn();
  const assistants = [assistant('lead', 'Lead', 'leader'), assistant('w1', 'Worker')];
  const utils = render(
    <TeamMembersPanel
      anchorRef={{ current: anchor } as React.RefObject<HTMLButtonElement | null>}
      assistants={assistants}
      activeSlotId='lead'
      statusMap={new Map()}
      colorOf={() => '#123456'}
      warmingUp={false}
      setLeaderDisabled={false}
      onSelectSlot={vi.fn()}
      onReorder={vi.fn()}
      onClose={onClose}
      onOpenSkillRequests={onOpenSkillRequests}
      pendingSkillRequests={2}
      skillRequestsSupported
      skillsBySlot={
        new Map<string, TeamMemberSkill[]>([
          [
            'w1',
            [
              { name: 'cron', source: 'team' },
              { name: 'pdf', source: 'assistant_default' },
            ],
          ],
          ['lead', [{ name: 'pdf', source: 'assistant_default' }]],
        ])
      }
      {...over}
    />
  );
  return { ...utils, onOpenSkillRequests, onClose, anchor };
};

describe('TeamMembersPanel skill indicators', () => {
  it('shows the read-only team-skill badge only for members with team-assigned skills', () => {
    renderMembersPanel();
    const badge = screen.getByTestId('team-panel-skills-w1');
    expect(badge.textContent).toContain('1');
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    expect(badge.getAttribute('title')).toBe('Team-assigned: 1 · Assistant default: 1');
    expect(screen.queryByTestId('team-panel-skills-lead')).toBeNull();
  });

  it('renders the always-available skill requests entry with pending count and opens the panel', () => {
    const { onOpenSkillRequests, onClose } = renderMembersPanel();
    const btn = screen.getByTestId('team-panel-skill-requests');
    expect(btn.getAttribute('aria-label')).toBe('Skill requests, 2 pending');
    expect(btn.textContent).toContain('2');
    fireEvent.click(btn);
    expect(onClose).toHaveBeenCalledWith(false);
    expect(onOpenSkillRequests).toHaveBeenCalledWith(btn);
  });

  it('shows the entry without a count when nothing is pending, and hides it when unsupported', () => {
    const { rerender } = renderMembersPanel({ pendingSkillRequests: 0 });
    const btn = screen.getByTestId('team-panel-skill-requests');
    expect(btn.getAttribute('aria-label')).toBe('Skill requests');
    expect(btn.textContent).toBe('');
    rerender(
      <TeamMembersPanel
        anchorRef={{ current: document.createElement('button') } as React.RefObject<HTMLButtonElement | null>}
        assistants={[assistant('lead', 'Lead', 'leader')]}
        activeSlotId='lead'
        statusMap={new Map()}
        colorOf={() => '#123'}
        warmingUp={false}
        setLeaderDisabled={false}
        onSelectSlot={vi.fn()}
        onReorder={vi.fn()}
        onClose={vi.fn()}
        onOpenSkillRequests={vi.fn()}
        skillRequestsSupported={false}
      />
    );
    expect(screen.queryByTestId('team-panel-skill-requests')).toBeNull();
  });
});

// ── TeamTabs skill dot ─────────────────────────────────────────────────────

const renderTabs = (skillsBySlot?: Map<string, TeamMemberSkill[]>, extra: Record<string, unknown> = {}) =>
  render(
    <TeamTabsProvider
      assistants={[assistant('lead', 'Lead', 'leader'), assistant('w1', 'Worker')]}
      statusMap={new Map()}
      defaultActiveSlotId='lead'
      team_id='team-1'
      renameAssistant={vi.fn().mockResolvedValue(undefined)}
      removeAssistant={vi.fn()}
      addAssistant={vi.fn().mockResolvedValue({ slot_id: 'new' })}
      setLeader={vi.fn().mockResolvedValue(undefined)}
    >
      <TeamTabs skillsBySlot={skillsBySlot} {...extra} />
    </TeamTabsProvider>
  );

describe('TeamTabs team-skill dot', () => {
  it('shows the 6px brand dot (and sr-only count) only for members with team-assigned skills', () => {
    renderTabs(
      new Map<string, TeamMemberSkill[]>([
        ['w1', [{ name: 'cron', source: 'team' }]],
        ['lead', [{ name: 'pdf', source: 'assistant_default' }]],
      ])
    );
    const dot = screen.getByTestId('team-tab-skills-w1');
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(dot.className).toContain('w-6px');
    expect(dot.className).toContain('h-6px');
    expect(screen.getByTestId('team-tab-w1').textContent).toContain('1 team skill');
    expect(screen.queryByTestId('team-tab-skills-lead')).toBeNull();
  });

  it('shows no dot when skills are unknown and keeps the right-hand action area at two buttons', () => {
    const { container } = render(
      <TeamTabsProvider
        assistants={[assistant('lead', 'Lead', 'leader'), assistant('w1', 'Worker')]}
        statusMap={new Map()}
        defaultActiveSlotId='lead'
        team_id='team-1'
        addAssistant={vi.fn().mockResolvedValue({ slot_id: 'new' })}
      >
        <TeamTabs />
      </TeamTabsProvider>
    );
    expect(screen.queryByTestId('team-tab-skills-lead')).toBeNull();
    expect(screen.queryByTestId('team-tab-skills-w1')).toBeNull();
    expect(container.querySelectorAll('[data-testid^="team-tab-skills-"]')).toHaveLength(0);
    // Existing fixed right-hand buttons remain the only icon-only actions in the bar.
    expect(screen.getByTestId('team-tab-add-member')).toBeInTheDocument();
  });

  it('passes pending skill requests to the members panel entry', async () => {
    const onOpenSkillRequests = vi.fn();
    renderTabs(undefined, {
      pendingSkillRequests: 3,
      skillRequestsSupported: true,
      onOpenSkillRequests,
    });
    fireEvent.click(screen.getByTestId('team-members-launcher'));
    const entry = await screen.findByTestId('team-panel-skill-requests');
    expect(entry.getAttribute('aria-label')).toBe('Skill requests, 3 pending');
    fireEvent.click(entry);
    await waitFor(() => expect(onOpenSkillRequests).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('team-members-panel')).toBeNull();
  });
});
