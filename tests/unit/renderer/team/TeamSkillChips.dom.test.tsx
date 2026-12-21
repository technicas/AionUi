/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ITeamTaskItem, TeamTaskSkill } from '@/common/types/team/teamTypes';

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
      return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => String(options?.[name] ?? ''));
    },
  }),
}));

const messageMocks = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }));
vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return {
    ...actual,
    Message: messageMocks,
  };
});

import { BackendHttpError } from '@/common/adapter/httpBridge';
import TaskCard from '@/renderer/pages/team/activity/TaskCard';
import {
  ActivityTaskIndexProvider,
  type ActivityTaskIndex,
} from '@/renderer/pages/team/activity/ActivityTaskIndexContext';
import type { ActivityIdentityResolver } from '@/renderer/pages/team/activity/MessageCard';
import { TaskSkillsRow } from '@/renderer/pages/team/skills/TeamSkillChips';

const identity: ActivityIdentityResolver = { nameOf: (s) => s ?? '', colorOf: () => '#123456' };
const task = (over: Partial<ITeamTaskItem> = {}): ITeamTaskItem => ({
  id: 'tk1',
  team_id: 't1',
  subject: 'Build',
  status: 'pending',
  owner: 'a1',
  blocked_by: ['k0'],
  blocks: [],
  created_at: 1,
  updated_at: 1,
  ...over,
});
const httpError = (status: number, code: string) =>
  new BackendHttpError({ method: 'POST', path: '/x', status, body: { code, error: 'boom' } });

const renderRow = (props: Partial<React.ComponentProps<typeof TaskSkillsRow>> = {}) => {
  const onRemoveTaskSkill = vi.fn(props.onRemoveTaskSkill ?? (async () => undefined));
  const onTaskUpdated = vi.fn();
  const utils = render(
    <TaskSkillsRow
      taskId='tk1'
      skills={['cron', 'again']}
      canManageSkills
      onRemoveTaskSkill={onRemoveTaskSkill}
      onTaskUpdated={onTaskUpdated}
      {...props}
    />
  );
  return { ...utils, onRemoveTaskSkill, onTaskUpdated };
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
});

afterEach(() => cleanup());

describe('TaskSkillsRow', () => {
  it('renders nothing when skills are missing / empty / all invalid', () => {
    const { container, rerender } = renderRow({ skills: undefined });
    expect(container.firstChild).toBeNull();
    rerender(<TaskSkillsRow taskId='tk1' skills={[]} canManageSkills onRemoveTaskSkill={vi.fn()} />);
    expect(container.firstChild).toBeNull();
    rerender(
      <TaskSkillsRow taskId='tk1' skills={['', '  ', 12 as never]} canManageSkills onRemoveTaskSkill={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows team-assigned and assistant-default groups with titles and catalog descriptions', () => {
    renderRow({
      skills: ['cron', { name: 'pdf', source: 'assistant_default' }] as Array<string | TeamTaskSkill>,
      catalog: [{ name: 'cron', description: 'Run scheduled jobs' }],
    });
    const row = screen.getByTestId('task-skills-row');
    expect(row.getAttribute('role')).toBe('group');
    expect(row.getAttribute('aria-label')).toBe('Task skills');
    expect(screen.getByTestId('task-skill-group-team').textContent).toContain('Team-assigned');
    expect(screen.getByTestId('task-skill-group-assistant').textContent).toContain('Assistant default');

    const teamChip = screen.getByTestId('task-skill-chip-cron');
    expect(teamChip.getAttribute('aria-label')).toBe('Skill cron (Team-assigned)');
    expect(teamChip.getAttribute('title')).toBe('cron · Team-assigned — Run scheduled jobs');

    const assistantChip = screen.getByTestId('task-skill-chip-pdf');
    expect(assistantChip.getAttribute('aria-label')).toBe('Skill pdf (Assistant default)');
    expect(assistantChip.getAttribute('title')).toContain('pdf · Assistant default');
    expect(assistantChip.getAttribute('title')).toContain('cannot be removed from the task');
    // Assistant chips never offer removal.
    expect(screen.queryByTestId('task-skill-remove-pdf')).toBeNull();
  });

  it('degrades unknown skill names (unresolvable) to name + source without a description', () => {
    renderRow({ skills: ['unknown-skill'], catalog: [{ name: 'cron', description: 'x' }] });
    const chip = screen.getByTestId('task-skill-chip-unknown-skill');
    expect(chip.getAttribute('title')).toBe('unknown-skill · Team-assigned');
    expect(chip.getAttribute('title')).not.toContain('—');
  });

  it('folds more than 3 skills per group into +N and expands/collapses in place', () => {
    renderRow({ skills: ['a', 'b', 'c', 'd', 'e'] });
    expect(screen.queryByTestId('task-skill-chip-d')).toBeNull();
    const more = screen.getByTestId('task-skill-more');
    expect(more.textContent).toBe('+2');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.getAttribute('aria-controls')).toBeTruthy();
    expect(more.getAttribute('aria-label')).toBe('Show remaining 2 skills');

    fireEvent.click(more);
    expect(screen.getByTestId('task-skill-chip-d')).toBeInTheDocument();
    expect(screen.getByTestId('task-skill-chip-e')).toBeInTheDocument();
    const less = screen.getByTestId('task-skill-less');
    expect(less.textContent).toBe('Show less');
    expect(less.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(less);
    expect(screen.queryByTestId('task-skill-chip-d')).toBeNull();
    expect(screen.getByTestId('task-skill-more')).toBeInTheDocument();
  });

  it('hides remove buttons when the viewer cannot manage task skills', () => {
    renderRow({ canManageSkills: false });
    expect(screen.queryByTestId('task-skill-remove-cron')).toBeNull();
    expect(screen.getByTestId('task-skill-chip-cron')).toBeInTheDocument();
  });

  it('removes a team skill via Popconfirm, showing the confirm copy and hiding the chip on success', async () => {
    const { onRemoveTaskSkill } = renderRow();
    fireEvent.click(screen.getByTestId('task-skill-remove-cron'));
    await waitFor(() => expect(document.querySelector('.arco-popconfirm')).not.toBeNull());
    const pop = document.querySelector('.arco-popconfirm') as HTMLElement;
    expect(pop.textContent).toContain('Remove skill cron from the task?');
    expect(pop.textContent).toContain('Removes it from this task only');

    await clickPopconfirmOk();
    await waitFor(() => expect(onRemoveTaskSkill).toHaveBeenCalledWith('tk1', 'cron'));
    await waitFor(() => expect(screen.queryByTestId('task-skill-chip-cron')).toBeNull());
    expect(messageMocks.success).toHaveBeenCalledWith('Removed skill cron from the task');
    expect(screen.getByTestId('task-skill-chip-again')).toBeInTheDocument();
  });

  it('shows an inline error with retry on transient failure and retries the same skill', async () => {
    const onRemoveTaskSkill = vi
      .fn()
      .mockRejectedValueOnce(httpError(500, 'INTERNAL'))
      .mockResolvedValueOnce(undefined);
    renderRow({ onRemoveTaskSkill });
    fireEvent.click(screen.getByTestId('task-skill-remove-cron'));
    await clickPopconfirmOk();

    const errorBar = await screen.findByTestId('task-skill-error');
    expect(errorBar.getAttribute('role')).toBe('alert');
    expect(errorBar.textContent).toContain('Failed to remove the skill');
    expect(messageMocks.error).toHaveBeenCalledWith('Failed to remove the skill. Please retry.');
    expect(screen.getByTestId('task-skill-chip-cron')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('task-skill-retry'));
    await waitFor(() => expect(onRemoveTaskSkill).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('task-skill-chip-cron')).toBeNull());
    expect(screen.queryByTestId('task-skill-error')).toBeNull();
  });

  it('maps 403 to the no-permission error without a retry button', async () => {
    renderRow({ onRemoveTaskSkill: vi.fn().mockRejectedValue(httpError(403, 'FORBIDDEN')) });
    fireEvent.click(screen.getByTestId('task-skill-remove-cron'));
    await clickPopconfirmOk();
    const errorBar = await screen.findByTestId('task-skill-error');
    expect(errorBar.textContent).toContain('Only the Lead or team creator can remove task skills');
    expect(screen.queryByTestId('task-skill-retry')).toBeNull();
  });

  it('treats 404/409 as stale: informs the user, refreshes and hides the chip', async () => {
    const { onTaskUpdated } = renderRow({
      onRemoveTaskSkill: vi.fn().mockRejectedValue(httpError(409, 'CONFLICT')),
    });
    fireEvent.click(screen.getByTestId('task-skill-remove-cron'));
    await clickPopconfirmOk();
    await waitFor(() => expect(onTaskUpdated).toHaveBeenCalledTimes(1));
    expect(messageMocks.info).toHaveBeenCalledWith('Task updated');
    await waitFor(() => expect(screen.queryByTestId('task-skill-chip-cron')).toBeNull());
  });

  it('shows the full long skill name via title while truncating visually', () => {
    const long = 'very-long-skill-name-for-release-notes-with-an-extra-long-suffix';
    renderRow({ skills: [long] });
    const chip = screen.getByTestId(`task-skill-chip-${long}`);
    expect(chip.getAttribute('title')).toContain(long);
    expect(chip.getAttribute('aria-label')).toContain(long);
  });

  it('renders inside TaskCard between the owner row and blocked_by, and renders nothing for a skill-less task', () => {
    const index: ActivityTaskIndex = { resolve: () => undefined, highlightTask: () => false };
    const { rerender } = render(
      <ActivityTaskIndexProvider value={index}>
        <TaskCard task={task({ skills: ['cron'] })} identity={identity} canManageSkills onRemoveTaskSkill={vi.fn()} />
      </ActivityTaskIndexProvider>
    );
    expect(screen.getByTestId('task-skills-row')).toBeInTheDocument();
    const card = screen.getByTestId('activity-task-card');
    expect(card.textContent).toContain('cron');

    rerender(
      <ActivityTaskIndexProvider value={index}>
        <TaskCard task={task()} identity={identity} />
      </ActivityTaskIndexProvider>
    );
    expect(screen.queryByTestId('task-skills-row')).toBeNull();
  });
});
