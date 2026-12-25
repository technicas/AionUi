/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * @vitest-environment node
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { team } from '@/common/adapter/ipcBridge';

const okResponse = (payload: unknown) =>
  new Response(JSON.stringify({ data: payload }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

const backendAssistant = (overrides: Record<string, unknown> = {}) => ({
  slot_id: 'slot-1',
  conversation_id: 'conv-1',
  role: 'lead',
  assistant_name: 'Worker',
  name: 'Worker',
  assistant_backend: 'claude',
  backend: 'claude',
  model: '',
  status: 'idle',
  context_reset: { supported: false, availability: 'leader_not_targetable' },
  ...overrides,
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('member_rules through the real team bridge body mappers (P5-1577 P1-1)', () => {
  it('team.create body carries agents[].member_rules and omits blank ones', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      okResponse({
        id: 'team-1',
        name: 'Rules Team',
        workspace: '/tmp',
        leader_assistant_id: 'a1',
        created_at: 1,
        updated_at: 1,
        assistants: [backendAssistant({ member_rules: 'Review every PR' })],
      })
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    await team.create.invoke({
      user_id: 'user-1',
      name: 'Rules Team',
      workspace: '/tmp',
      workspace_mode: 'shared',
      agents: [
        { role: 'leader', assistant_name: 'Lead', assistant_id: 'a1', model: '', member_rules: '  Review every PR  ' },
        { role: 'teammate', assistant_name: 'Worker', assistant_id: 'a2', model: '', member_rules: '   ' },
      ],
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/teams');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body.agents[0]).toMatchObject({
      name: 'Lead',
      role: 'lead',
      assistant_id: 'a1',
      member_rules: 'Review every PR',
    });
    expect(body.agents[1]).not.toHaveProperty('member_rules');
  });

  it('team.addAgent body.assistant carries member_rules and maps the saved value back', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      okResponse(
        backendAssistant({
          slot_id: 'slot-new',
          conversation_id: 'conv-new',
          role: 'teammate',
          context_reset: { supported: true, availability: 'ready' },
          member_rules: 'Only review PRs',
        })
      )
    );
    vi.stubGlobal('fetch', fetchSpy);
    vi.spyOn(console, 'debug').mockImplementation(() => {});

    const created = await team.addAgent.invoke({
      team_id: 'team-1',
      assistant: {
        role: 'teammate',
        assistant_name: 'Worker',
        assistant_id: 'a2',
        model: 'claude-sonnet',
        member_rules: ' Only review PRs ',
      },
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/api/teams/team-1/agents');
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body.assistant).toMatchObject({
      name: 'Worker',
      role: 'teammate',
      assistant_id: 'a2',
      member_rules: 'Only review PRs',
    });
    expect(created.member_rules).toBe('Only review PRs');
  });
});
