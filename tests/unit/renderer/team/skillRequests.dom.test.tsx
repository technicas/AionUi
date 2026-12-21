/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import React, { useRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ITeamSkillRequestDecisionResponse, TeamSkillRequest } from '@/common/types/team/teamTypes';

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
const readLocale = (module: string, locale = 'en-US'): Record<string, string> =>
  flatten(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, `${module}.json`), 'utf-8')) as Record<string, unknown>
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
      return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) =>
        options?.[name] !== undefined ? String(options[name]) : ''
      );
    },
  }),
}));

const messageMocks = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }));
vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return { ...actual, Message: messageMocks };
});

const bridge = vi.hoisted(() => {
  const handlers: Record<string, Array<(event: unknown) => void>> = {};
  const makeChannel = (name: string) => ({
    on: vi.fn((handler: (event: unknown) => void) => {
      handlers[name] = [...(handlers[name] ?? []), handler];
      return vi.fn();
    }),
  });
  return {
    handlers,
    listSkillRequests: vi.fn(),
    decideSkillRequest: vi.fn(),
    skillRequestChanged: makeChannel('skillRequestChanged'),
    agentSkillsChanged: makeChannel('agentSkillsChanged'),
  };
});

vi.mock('@/common', () => ({
  ipcBridge: {
    team: {
      listSkillRequests: { invoke: (...args: unknown[]) => bridge.listSkillRequests(...args) },
      decideSkillRequest: { invoke: (...args: unknown[]) => bridge.decideSkillRequest(...args) },
      skillRequestChanged: bridge.skillRequestChanged,
      agentSkillsChanged: bridge.agentSkillsChanged,
    },
  },
}));

import { BackendHttpError } from '@/common/adapter/httpBridge';
import SkillRequestsButton from '@/renderer/pages/team/skills/SkillRequestsButton';
import SkillRequestsPanel from '@/renderer/pages/team/skills/SkillRequestsPanel';
import { useTeamSkillRequests } from '@/renderer/pages/team/skills/useTeamSkills';
import type { ActivityIdentityResolver } from '@/renderer/pages/team/activity/MessageCard';

const read = (obj: unknown, key: string): unknown => {
  let cursor = obj;
  for (const part of key.split('.')) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
};

const identity: ActivityIdentityResolver = {
  nameOf: (slotId) => (slotId === 'lead' ? 'Lead' : slotId === 'w1' ? 'Worker' : (slotId ?? '')),
  colorOf: () => '#123456',
};

const httpError = (status: number, code: string, message = 'err', details?: unknown) =>
  new BackendHttpError({ method: 'POST', path: '/x', status, body: { code, error: message, details } });

const req = (over: Partial<TeamSkillRequest> = {}): TeamSkillRequest => ({
  id: 'r1',
  team_id: 't1',
  requester_slot_id: 'w1',
  skills: ['cron'],
  status: 'pending',
  created_at: 1000,
  ...over,
});

let server: TeamSkillRequest[] = [];

const resetServer = (items: TeamSkillRequest[] = []) => {
  server = items.map((item) => ({ ...item }));
  bridge.listSkillRequests.mockReset();
  bridge.listSkillRequests.mockImplementation(async () => ({
    requests: server.map((item) => ({ ...item })),
    pending_count: server.filter((item) => item.status === 'pending').length,
  }));
  bridge.decideSkillRequest.mockReset();
  bridge.decideSkillRequest.mockImplementation(
    async (params: { request_id: string; decision: 'approve' | 'reject'; reason?: string }) => {
      const index = server.findIndex((item) => item.id === params.request_id);
      const current = server[index];
      const updated: TeamSkillRequest = {
        ...current,
        status: params.decision === 'approve' ? 'approved' : 'rejected',
        decided_at: 2000,
        decided_by_kind: 'user',
        ...(params.decision === 'reject' && params.reason ? { decision_reason: params.reason } : {}),
        ...(params.decision === 'approve' ? { applied_skills: current.skills } : {}),
      };
      server[index] = updated;
      const response: ITeamSkillRequestDecisionResponse = {
        request: updated,
        ...(params.decision === 'approve' ? { applied: current.skills, already_present: [] } : {}),
      };
      return response;
    }
  );
  bridge.handlers.skillRequestChanged = [];
  bridge.handlers.agentSkillsChanged = [];
};

type HostProps = {
  canApprove?: boolean;
  onMemberSkillsChanged?: () => void;
  pendingCountOverride?: number;
};

const Host: React.FC<HostProps> = ({ canApprove = true, onMemberSkillsChanged }) => {
  const requests = useTeamSkillRequests('t1', onMemberSkillsChanged);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  return (
    <div>
      <button
        ref={btnRef}
        data-testid='open-requests'
        onClick={() => {
          anchorRef.current = btnRef.current;
          setOpen(true);
        }}
      >
        open
      </button>
      <SkillRequestsButton
        pendingCount={requests.pendingCount}
        open={open}
        panelId='team-skill-requests-panel'
        buttonRef={btnRef}
        onClick={() => {
          if (open) {
            setOpen(false);
            requestAnimationFrame(() => btnRef.current?.focus());
          } else {
            anchorRef.current = btnRef.current;
            setOpen(true);
          }
        }}
      />
      {open && requests.supported && (
        <SkillRequestsPanel
          anchorRef={anchorRef}
          requests={requests}
          identity={identity}
          canApprove={canApprove}
          onClose={(restore) => {
            setOpen(false);
            if (restore) requestAnimationFrame(() => (anchorRef.current as HTMLElement | null)?.focus?.());
          }}
        />
      )}
    </div>
  );
};

const renderHost = (props: HostProps = {}) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <Host {...props} />
    </SWRConfig>
  );

const emitEvent = async (channel: 'skillRequestChanged' | 'agentSkillsChanged', event: unknown) => {
  await act(async () => {
    for (const handler of bridge.handlers[channel] ?? []) handler(event);
  });
};

const textareaOf = (selector: string): HTMLTextAreaElement => {
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) throw new Error(`missing ${selector}`);
  return (el.tagName === 'TEXTAREA' ? el : (el.querySelector('textarea') ?? el)) as HTMLTextAreaElement;
};

beforeEach(() => {
  messageMocks.success.mockClear();
  messageMocks.info.mockClear();
  messageMocks.error.mockClear();
  resetServer();
});

afterEach(() => cleanup());

describe('useTeamSkillRequests + SkillRequestsButton + SkillRequestsPanel', () => {
  it('shows the header entry only when pending > 0 and loads pending/processed lists', async () => {
    resetServer([
      req({ id: 'r1', requester_slot_id: 'w1', skills: ['cron'], reason: 'Need cron', created_at: 1000 }),
      req({
        id: 'r2',
        requester_slot_id: 'w2',
        requester_name: 'Designer',
        skills: ['ui-ux-pro-max'],
        created_at: 2000,
      }),
      req({
        id: 'r3',
        status: 'approved',
        skills: ['pdf'],
        created_at: 500,
        decided_at: 1500,
        decided_by_kind: 'user',
        applied_skills: ['pdf'],
      }),
      req({
        id: 'r4',
        status: 'rejected',
        skills: ['xlsx'],
        created_at: 600,
        decided_at: 1600,
        decided_by_kind: 'lead',
        decided_by_name: 'Lead AI',
        decision_reason: 'Not needed',
      }),
    ]);
    renderHost();
    const entry = await waitFor(() => {
      const el = document.querySelector('[data-testid="team-skill-requests-btn"]') as HTMLElement | null;
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(entry.textContent).toContain('Skill requests');
    expect(entry.textContent).toContain('2');
    expect(entry.getAttribute('aria-label')).toBe('Skill requests, 2 pending');
    expect(entry.getAttribute('aria-haspopup')).toBe('dialog');
    expect(entry.getAttribute('aria-expanded')).toBe('false');
    expect(bridge.listSkillRequests).toHaveBeenCalledWith({ team_id: 't1', status: 'all', limit: 100 });

    fireEvent.click(entry);
    const panel = await screen.findByTestId('team-skill-requests-panel');
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('false');
    expect(entry.getAttribute('aria-expanded')).toBe('true');
    expect(panel.textContent).toContain('Pending (2)');
    // Pending sorted newest first.
    const items = [...panel.querySelectorAll('[data-request-status="pending"]')];
    expect(items.map((el) => el.getAttribute('data-testid'))).toEqual([
      'team-skill-requests-item-r2',
      'team-skill-requests-item-r1',
    ]);
    expect(items[1].textContent).toContain('Need cron');
    expect(items[1].textContent).toContain('Worker');
    expect(items[0].textContent).toContain('Designer');

    fireEvent.click(screen.getByTestId('team-skill-requests-tab-processed'));
    await waitFor(() => expect(screen.getByTestId('team-skill-requests-item-r4')).toBeInTheDocument());
    expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull();
    expect(screen.getByTestId('team-skill-requests-item-r4').textContent).toContain('Rejected');
    expect(screen.getByTestId('team-skill-requests-item-r4').textContent).toContain('Lead AI');
    expect(screen.getByTestId('team-skill-requests-item-r4').textContent).toContain('Not needed');
    expect(screen.getByTestId('team-skill-requests-item-r3').textContent).toContain('Approved');
    expect(screen.getByTestId('team-skill-requests-item-r3').textContent).toContain('By user');
    expect(screen.getByTestId('team-skill-requests-item-r3').textContent).toContain('Applied: pdf');
  });

  it('hides the header entry and shows the pending empty state when nothing is pending', async () => {
    resetServer([]);
    renderHost();
    fireEvent.click(screen.getByTestId('open-requests'));
    const panel = await screen.findByTestId('team-skill-requests-panel');
    await waitFor(() => expect(screen.getByTestId('team-skill-requests-empty')).toBeInTheDocument());
    expect(panel.textContent).toContain('No pending skill requests');
    expect(panel.textContent).toContain('Members can request skills from the Lead in chat');
    expect(screen.queryByTestId('team-skill-requests-btn')).toBeNull();

    fireEvent.click(screen.getByTestId('team-skill-requests-tab-processed'));
    await waitFor(() =>
      expect(screen.getByTestId('team-skill-requests-empty').textContent).toContain('No processed requests yet')
    );
  });

  it('shows 99+ in the entry count', async () => {
    resetServer(Array.from({ length: 100 }, (_, i) => req({ id: `r${i}`, created_at: i })));
    renderHost();
    const entry = await waitFor(() => {
      const el = document.querySelector('[data-testid="team-skill-requests-btn"]') as HTMLElement | null;
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(entry.textContent).toContain('99+');
  });

  it('approves a request: decision call, toast, removal from pending, count decrement, member refresh', async () => {
    resetServer([
      req({ id: 'r1', requester_slot_id: 'w1', skills: ['cron'] }),
      req({ id: 'r2', requester_slot_id: 'w2', requester_name: 'Designer', skills: ['pdf'], created_at: 2000 }),
    ]);
    const onMemberSkillsChanged = vi.fn();
    renderHost({ onMemberSkillsChanged });
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    const approve = await screen.findByTestId('team-skill-requests-approve-r1');
    await act(async () => {
      fireEvent.click(approve);
    });

    expect(bridge.decideSkillRequest).toHaveBeenCalledWith({
      team_id: 't1',
      request_id: 'r1',
      decision: 'approve',
    });
    expect(messageMocks.success).toHaveBeenCalledWith('Approved Worker to use skill cron');
    expect(onMemberSkillsChanged).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull());
    expect(screen.getByTestId('team-skill-requests-item-r2')).toBeInTheDocument();
    expect(screen.getByTestId('team-skill-requests-panel').textContent).toContain('Pending (1)');
  });

  it('uses the already-present toast variant when approve adds nothing new', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    bridge.decideSkillRequest.mockImplementation(async () => ({
      request: req({
        id: 'r1',
        status: 'approved',
        decided_at: 2000,
        decided_by_kind: 'user',
        already_present_skills: ['cron'],
      }),
      applied: [],
      already_present: ['cron'],
    }));
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    await act(async () => {
      fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    });
    expect(messageMocks.info).toHaveBeenCalledWith('Worker already has skill cron');
  });

  it('rejects with an inline optional reason: focus, Esc cancel, empty reason omitted, trimmed reason sent', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    const rejectBtn = await screen.findByTestId('team-skill-requests-reject-r1');
    fireEvent.click(rejectBtn);

    const textarea = textareaOf('[data-testid="team-skill-requests-reject-reason-r1"]');
    await waitFor(() => expect(document.activeElement).toBe(textarea));
    expect(screen.getByTestId('team-skill-requests-panel').textContent).toContain(
      'Your reason will be shared with the requester'
    );

    // Esc cancels and restores focus to the (remounted) reject button.
    fireEvent.keyDown(textarea, { key: 'Escape' });
    await waitFor(() => expect(textarea.isConnected).toBe(false));
    await waitFor(() =>
      expect((document.activeElement as HTMLElement | null)?.getAttribute('data-testid')).toBe(
        'team-skill-requests-reject-r1'
      )
    );

    // Empty reason → no `reason` field.
    fireEvent.click(screen.getByTestId('team-skill-requests-reject-r1'));
    await screen.findByTestId('team-skill-requests-reject-confirm-r1');
    await act(async () => {
      fireEvent.click(screen.getByTestId('team-skill-requests-reject-confirm-r1'));
    });
    expect(bridge.decideSkillRequest).toHaveBeenLastCalledWith({
      team_id: 't1',
      request_id: 'r1',
      decision: 'reject',
    });
    expect(messageMocks.success).toHaveBeenCalledWith("Rejected Worker's skill request");
  });

  it('sends a trimmed reject reason and keeps it in the processed tab', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    fireEvent.click(await screen.findByTestId('team-skill-requests-reject-r1'));
    fireEvent.change(textareaOf('[data-testid="team-skill-requests-reject-reason-r1"]'), {
      target: { value: '  Not needed  ' },
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('team-skill-requests-reject-confirm-r1'));
    });
    expect(bridge.decideSkillRequest).toHaveBeenLastCalledWith({
      team_id: 't1',
      request_id: 'r1',
      decision: 'reject',
      reason: 'Not needed',
    });
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull());
    fireEvent.click(screen.getByTestId('team-skill-requests-tab-processed'));
    const item = await screen.findByTestId('team-skill-requests-item-r1');
    expect(item.textContent).toContain('Not needed');
  });

  it('shows an inline retryable error and retries the same action on success', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    const original = bridge.decideSkillRequest.getMockImplementation()!;
    bridge.decideSkillRequest.mockRejectedValueOnce(httpError(500, 'INTERNAL')).mockImplementationOnce(original);
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    await act(async () => {
      fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    });
    const error = await screen.findByTestId('team-skill-requests-error-r1');
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent).toContain('Action failed. Please retry.');
    expect(messageMocks.error).toHaveBeenCalledWith('Action failed. Please retry.');
    expect(screen.getByTestId('team-skill-requests-item-r1')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('team-skill-requests-retry-r1'));
    });
    expect(bridge.decideSkillRequest).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull());
  });

  it('handles 409 already-handled: info toast, terminal item after refresh, no retry', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    bridge.decideSkillRequest.mockImplementation(async () => {
      server[0] = { ...server[0], status: 'approved', decided_at: 2000, decided_by_kind: 'lead' };
      throw httpError(409, 'TEAM_SKILL_REQUEST_ALREADY_DECIDED');
    });
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    await act(async () => {
      fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    });
    expect(messageMocks.info).toHaveBeenCalledWith('This request has already been handled');
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull());
    fireEvent.click(screen.getByTestId('team-skill-requests-tab-processed'));
    expect((await screen.findByTestId('team-skill-requests-item-r1')).textContent).toContain('Approved');
  });

  it('handles 410 expired: info toast and terminal state after refresh', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    bridge.decideSkillRequest.mockImplementation(async () => {
      server[0] = { ...server[0], status: 'expired', decided_at: 2000 };
      throw httpError(410, 'TEAM_SKILL_REQUEST_EXPIRED');
    });
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    await act(async () => {
      fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    });
    expect(messageMocks.info).toHaveBeenCalledWith('This request has expired');
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull());
  });

  it('handles 403 forbidden: warning bar, read-only list, no action buttons', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    expect(screen.queryByTestId('team-skill-requests-no-permission')).toBeNull();
    bridge.decideSkillRequest.mockRejectedValueOnce(httpError(403, 'FORBIDDEN'));
    await act(async () => {
      fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    });
    expect(await screen.findByTestId('team-skill-requests-no-permission')).toHaveTextContent(
      'Only the team creator or the Lead can approve skill requests'
    );
    expect(messageMocks.error).toHaveBeenCalledWith('Only the team creator or the Lead can approve skill requests');
    expect(screen.queryByTestId('team-skill-requests-approve-r1')).toBeNull();
    expect(screen.queryByTestId('team-skill-requests-reject-r1')).toBeNull();
    expect(screen.getByTestId('team-skill-requests-item-r1')).toBeInTheDocument();
  });

  it('renders read-only when canApprove is false', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    renderHost({ canApprove: false });
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    expect(await screen.findByTestId('team-skill-requests-no-permission')).toBeInTheDocument();
    expect(screen.queryByTestId('team-skill-requests-approve-r1')).toBeNull();
    expect(screen.queryByTestId('team-skill-requests-reject-r1')).toBeNull();
  });

  it('handles 422 TEAM_SKILL_UNKNOWN: inline error lists unknown skills, stays pending, no retry', async () => {
    resetServer([req({ id: 'r1', skills: ['gone-skill'] })]);
    bridge.decideSkillRequest.mockRejectedValueOnce(
      httpError(422, 'TEAM_SKILL_UNKNOWN', 'skill not found', { unknown_skills: ['gone-skill'] })
    );
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    await act(async () => {
      fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    });
    const error = await screen.findByTestId('team-skill-requests-error-r1');
    expect(error.textContent).toContain('Skill unavailable: gone-skill');
    expect(screen.queryByTestId('team-skill-requests-retry-r1')).toBeNull();
    expect(screen.getByTestId('team-skill-requests-item-r1')).toBeInTheDocument();
  });

  it('shows a load error with retry, then recovers', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    const impl = bridge.listSkillRequests.getMockImplementation()!;
    bridge.listSkillRequests.mockRejectedValueOnce(new Error('offline')).mockImplementation(impl);
    renderHost();
    fireEvent.click(screen.getByTestId('open-requests'));
    const loadError = await screen.findByTestId('team-skill-requests-load-error');
    expect(loadError.textContent).toContain('Unable to load skill requests');
    await act(async () => {
      fireEvent.click(screen.getByTestId('team-skill-requests-load-retry'));
    });
    expect(await screen.findByTestId('team-skill-requests-item-r1')).toBeInTheDocument();
  });

  it('is single-flight: while one approval is in flight, every other action is disabled', async () => {
    resetServer([
      req({ id: 'r1', requester_slot_id: 'w1', skills: ['cron'] }),
      req({ id: 'r2', requester_slot_id: 'w2', requester_name: 'Designer', skills: ['pdf'], created_at: 2000 }),
    ]);
    let resolve!: (v: ITeamSkillRequestDecisionResponse) => void;
    bridge.decideSkillRequest.mockImplementationOnce(
      () =>
        new Promise<ITeamSkillRequestDecisionResponse>((r) => {
          resolve = r;
        })
    );
    renderHost();
    fireEvent.click(await screen.findByTestId('team-skill-requests-btn'));
    fireEvent.click(await screen.findByTestId('team-skill-requests-approve-r1'));
    await waitFor(() => expect(screen.getByTestId('team-skill-requests-approve-r1')).toBeDisabled());
    expect(screen.getByTestId('team-skill-requests-reject-r2')).toBeDisabled();
    fireEvent.click(screen.getByTestId('team-skill-requests-approve-r2'));
    expect(bridge.decideSkillRequest).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('team-skill-requests-item-r1').getAttribute('aria-busy')).toBe('true');

    server[0] = { ...server[0], status: 'approved', decided_at: 2000, decided_by_kind: 'user' };
    await act(async () => {
      resolve({
        request: req({ id: 'r1', status: 'approved', decided_at: 2000, decided_by_kind: 'user' }),
        applied: ['cron'],
      });
    });
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-item-r1')).toBeNull());
  });

  it('applies WS skillRequestChanged events: created inserts, decided updates, cancelled removes from pending', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    const onChanged = vi.fn();
    renderHost({ onMemberSkillsChanged: onChanged });
    await screen.findByTestId('team-skill-requests-btn');

    // Other team's event is ignored.
    await emitEvent('skillRequestChanged', {
      team_id: 'other',
      change: 'created',
      request: req({ id: 'rx', team_id: 'other' }),
    });

    await emitEvent('skillRequestChanged', {
      team_id: 't1',
      change: 'created',
      request: req({ id: 'r2', skills: ['pdf'], created_at: 2000 }),
    });
    await waitFor(() => expect(screen.getByTestId('team-skill-requests-btn').textContent).toContain('2'));

    await emitEvent('skillRequestChanged', {
      team_id: 't1',
      change: 'decided',
      request: req({ id: 'r1', status: 'approved', decided_at: 3000, decided_by_kind: 'lead' }),
    });
    await waitFor(() => expect(screen.getByTestId('team-skill-requests-btn').textContent).toContain('1'));
    expect(onChanged).toHaveBeenCalled();

    await emitEvent('skillRequestChanged', {
      team_id: 't1',
      change: 'cancelled',
      request: req({ id: 'r2', status: 'cancelled', created_at: 2000 }),
    });
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-btn')).toBeNull());
  });

  it('closes on Escape, outside click and the close button, restoring focus to the trigger', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    renderHost();
    const entry = await screen.findByTestId('team-skill-requests-btn');

    fireEvent.click(entry);
    await screen.findByTestId('team-skill-requests-panel');
    fireEvent.keyDown(screen.getByTestId('team-skill-requests-panel'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-panel')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(entry));

    fireEvent.click(entry);
    await screen.findByTestId('team-skill-requests-panel');
    fireEvent.click(screen.getByTestId('team-skill-requests-close'));
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-panel')).toBeNull());

    fireEvent.click(entry);
    await screen.findByTestId('team-skill-requests-panel');
    act(() => {
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    });
    await waitFor(() => expect(screen.queryByTestId('team-skill-requests-panel')).toBeNull());
  });

  it('hides the entry and skips fetching when the bridge lacks skill-request endpoints (degrade)', async () => {
    resetServer([req({ id: 'r1', skills: ['cron'] })]);
    const original = bridge.listSkillRequests;
    // Simulate an older backend: remove the method from the mocked team bridge.
    const mod = await import('@/common');
    const team = mod.ipcBridge.team as unknown as Record<string, unknown>;
    const saved = team.listSkillRequests;
    delete team.listSkillRequests;
    try {
      renderHost();
      await waitFor(() => expect(screen.queryByTestId('team-skill-requests-btn')).toBeNull());
      expect(original).not.toHaveBeenCalled();
    } finally {
      team.listSkillRequests = saved;
    }
  });
});

describe('13 locale key completeness for team skills UI', () => {
  const LOCALES = [
    'zh-CN',
    'en-US',
    'ja-JP',
    'zh-TW',
    'ko-KR',
    'tr-TR',
    'ru-RU',
    'uk-UA',
    'pt-BR',
    'de-DE',
    'es-ES',
    'fr-FR',
    'fa-IR',
  ];
  const SKILL_KEYS = [
    'group.team',
    'group.assistant',
    'taskSkillsAria',
    'chipAria',
    'chipTitle',
    'chipTitleDesc',
    'chipAssistantHint',
    'more',
    'moreAria',
    'moreAria_one',
    'moreAria_other',
    'less',
    'lessAria',
    'removeAria',
    'removeConfirmTitle',
    'removeConfirmContent',
    'removeConfirmOk',
    'removeSuccess',
    'removeFailed',
    'removeNoPermission',
    'taskUpdated',
    'memberUpdated',
    'removing',
    'memberChip',
    'memberChipAria',
    'memberChipAriaTeam',
    'memberBadgeAria',
    'memberBadgeAria_one',
    'memberBadgeAria_other',
    'memberBadgeTitle',
    'memberPopoverTitle',
    'memberEmpty',
    'assistantNote',
    'nextTurnHint',
    'memberRemoveAria',
    'memberRemoveConfirmTitle',
    'memberRemoveConfirmContent',
    'memberRemoveConfirmOk',
    'memberRemoveSuccess',
    'memberRemoveFailed',
    'memberRemoveNoPermission',
    'memberSkillsLoadFailed',
    'memberSkillsLoading',
    'tabSkillsAria',
    'tabSkillsAria_one',
    'tabSkillsAria_other',
  ];
  const REQUEST_KEYS = [
    'title',
    'entryAria',
    'entryAria_one',
    'entryAria_other',
    'entryAriaNone',
    'tabPending',
    'tabPending_one',
    'tabPending_other',
    'tabProcessed',
    'loading',
    'loadFailed',
    'empty',
    'emptyHint',
    'emptyProcessed',
    'requesterLabel',
    'approve',
    'reject',
    'approving',
    'rejecting',
    'rejectReasonPlaceholder',
    'rejectReasonHint',
    'rejectConfirm',
    'approvedToast',
    'rejectedToast',
    'approvedResultAlready',
    'status.pending',
    'status.approved',
    'status.rejected',
    'status.expired',
    'status.cancelled',
    'decidedByUser',
    'decidedByLead',
    'decidedAt',
    'alreadyHandled',
    'alreadyHandledHint',
    'expiredHint',
    'cancelledHint',
    'noPermission',
    'actionFailed',
    'retryAction',
    'requesterUnknown',
    'errUnknownSkill',
    'itemAria',
    'appliedSkills',
    'alreadyPresentSkills',
  ];

  it.each(LOCALES)('%s defines every team.skills.* and team.skillRequests.* key as a non-empty string', (locale) => {
    const messages = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'team.json'), 'utf-8'));
    for (const key of SKILL_KEYS) {
      const value = read(messages, `skills.${key}`);
      expect(typeof value === 'string' && value.trim().length > 0, `${locale} team.skills.${key}`).toBe(true);
    }
    for (const key of REQUEST_KEYS) {
      const value = read(messages, `skillRequests.${key}`);
      expect(typeof value === 'string' && value.trim().length > 0, `${locale} team.skillRequests.${key}`).toBe(true);
    }
  });

  it('keeps required placeholders in every locale', () => {
    const checks: Array<[string, string[]]> = [
      ['skills.chipAria', ['skill', 'source']],
      ['skills.removeConfirmTitle', ['skill']],
      ['skills.memberChipAriaTeam', ['name', 'count', 'team']],
      ['skills.memberBadgeTitle', ['team', 'base']],
      ['skillRequests.entryAria_other', ['count']],
      ['skillRequests.approvedToast', ['member', 'skill']],
      ['skillRequests.approvedResultAlready', ['member', 'skill']],
      ['skillRequests.decidedAt', ['by', 'time']],
      ['skillRequests.errUnknownSkill', ['skills']],
      ['skillRequests.itemAria', ['member', 'skills']],
    ];
    for (const locale of LOCALES) {
      const messages = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'team.json'), 'utf-8'));
      for (const [key, vars] of checks) {
        const text = String(read(messages, key));
        for (const v of vars) expect(text, `${locale} ${key} needs {{${v}}}`).toContain(`{{${v}}}`);
      }
    }
  });

  it('zh-CN carries the expected Chinese terminology', () => {
    const zh = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'zh-CN', 'team.json'), 'utf-8'));
    expect(read(zh, 'skills.group.team')).toBe('团队分配');
    expect(read(zh, 'skills.group.assistant')).toBe('助手自带');
    expect(read(zh, 'skillRequests.title')).toBe('技能申请');
    expect(read(zh, 'skillRequests.approve')).toBe('批准');
    expect(read(zh, 'skillRequests.reject')).toBe('拒绝');
  });
});
