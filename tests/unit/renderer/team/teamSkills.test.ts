/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';

import { BackendHttpError } from '@/common/adapter/httpBridge';
import {
  fromBackendAgentSkillsResponse,
  fromBackendAssistant,
  fromBackendSkillRequest,
  fromBackendSkillRequestDecision,
  fromBackendSkillRequestList,
} from '@/common/adapter/teamMapper';
import type { TeamSkillRequest } from '@/common/types/team/teamTypes';
import {
  assistantSkillCount,
  availableSkillsForMember,
  classifySkillAssignError,
  classifySkillMutationError,
  classifySkillRequestError,
  findSkillDescription,
  formatPendingCount,
  groupMemberSkills,
  groupTaskSkills,
  MAX_SKILLS_PER_ASSIGN,
  memberSkillsFromConversationExtra,
  normalizeMemberSkills,
  normalizeTaskSkills,
  requestDecider,
  requestStatusKey,
  requesterDisplayName,
  sliceVisible,
  skillsFromAgentSkillsChanged,
  sortRequestsDesc,
  splitSkillRequests,
  teamSkillCount,
} from '@/renderer/pages/team/skills/skillModel';
import { computePanelPosition } from '@/renderer/pages/team/skills/panelAnchor';

const httpError = (status: number, code: string, details?: unknown, message = 'err'): BackendHttpError =>
  new BackendHttpError({
    method: 'POST',
    path: '/api/teams/t1/skill-requests/r1/decision',
    status,
    body: { code, error: message, details },
  });

const request = (over: Partial<TeamSkillRequest> = {}): TeamSkillRequest => ({
  id: 'r1',
  team_id: 't1',
  requester_slot_id: 'slot-abc123',
  skills: ['cron'],
  status: 'pending',
  created_at: 1000,
  ...over,
});

describe('task skill normalization', () => {
  it('normalizes strings, objects, unknown sources, duplicates and empties', () => {
    expect(normalizeTaskSkills(undefined)).toEqual([]);
    expect(normalizeTaskSkills('cron')).toEqual([]);
    expect(
      normalizeTaskSkills([
        'cron',
        ' cron ',
        '',
        { name: 'again', source: 'team' },
        { name: 'pdf', source: 'assistant_default' },
        { name: 'weird', source: 'other' },
        { name: '  ' },
        42,
      ])
    ).toEqual([
      { name: 'cron', source: 'team' },
      { name: 'again', source: 'team' },
      { name: 'pdf', source: 'assistant_default' },
      { name: 'weird', source: 'team' },
    ]);
  });

  it('groups by source preserving first-seen order and slices visible skills', () => {
    const skills = normalizeTaskSkills(['a', { name: 'b', source: 'assistant_default' }, 'c', 'd', 'e']);
    const groups = groupTaskSkills(skills);
    expect(groups.team.map((s) => s.name)).toEqual(['a', 'c', 'd', 'e']);
    expect(groups.assistant.map((s) => s.name)).toEqual(['b']);
    expect(sliceVisible(groups.team, 3)).toEqual({
      visible: [
        { name: 'a', source: 'team' },
        { name: 'c', source: 'team' },
        { name: 'd', source: 'team' },
      ],
      hidden: 1,
    });
  });
});

describe('member skill normalization', () => {
  it('treats bare strings / unknown sources as read-only assistant_default and prefers team on duplicates', () => {
    expect(normalizeMemberSkills(undefined)).toEqual([]);
    expect(
      normalizeMemberSkills([
        'cron',
        { name: 'again', source: 'team' },
        { name: 'pdf', source: 'auto_inject' },
        { name: 'again', source: 'assistant_default' },
        { name: '', source: 'team' },
      ])
    ).toEqual([
      { name: 'cron', source: 'assistant_default' },
      { name: 'again', source: 'team' },
      { name: 'pdf', source: 'auto_inject' },
    ]);
  });

  it('groups assistant_default + auto_inject into the assistant group and counts team skills', () => {
    const skills = normalizeMemberSkills([
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'auto_inject' },
      { name: 'xlsx', source: 'assistant_default' },
    ]);
    const groups = groupMemberSkills(skills);
    expect(groups.team.map((s) => s.name)).toEqual(['cron']);
    expect(groups.assistant.map((s) => s.name)).toEqual(['pdf', 'xlsx']);
    expect(teamSkillCount(skills)).toBe(1);
    expect(assistantSkillCount(skills)).toBe(2);
    expect(teamSkillCount(undefined)).toBe(0);
  });

  it('derives skills from agentSkillsChanged and conversation extra', () => {
    expect(skillsFromAgentSkillsChanged(['cron', 'pdf'], ['cron'])).toEqual([
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'assistant_default' },
    ]);
    expect(memberSkillsFromConversationExtra({})).toBeUndefined();
    expect(memberSkillsFromConversationExtra({ skills: 'cron' })).toBeUndefined();
    expect(
      memberSkillsFromConversationExtra({
        skills: ['cron', 'pdf'],
        team_assigned_skills: ['cron', { skill: 'pdf' }],
      })
    ).toEqual([
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'team' },
    ]);
    expect(
      memberSkillsFromConversationExtra({
        skills: ['cron', 'pdf'],
        team_assigned_skills: [{ name: 'cron' }],
      })
    ).toEqual([
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'assistant_default' },
    ]);
    expect(memberSkillsFromConversationExtra({ skills: ['cron'] })).toEqual([
      { name: 'cron', source: 'assistant_default' },
    ]);
  });

  it('resolves a catalog description only when the skill is resolvable', () => {
    const catalog = [
      { name: 'cron', description: 'Run scheduled jobs' },
      { name: 'empty', description: '  ' },
    ];
    expect(findSkillDescription(catalog, 'cron')).toBe('Run scheduled jobs');
    expect(findSkillDescription(catalog, 'empty')).toBeUndefined();
    expect(findSkillDescription(catalog, 'missing')).toBeUndefined();
    expect(findSkillDescription(undefined, 'cron')).toBeUndefined();
  });
});

describe('skill request helpers', () => {
  it('splits pending/processed and sorts descending by relevant timestamp', () => {
    const items = [
      request({ id: 'old', created_at: 100 }),
      request({ id: 'new', created_at: 300 }),
      request({ id: 'done-old', status: 'approved', created_at: 400, decided_at: 500 }),
      request({ id: 'done-new', status: 'rejected', created_at: 600, decided_at: 700 }),
    ];
    const { pending, processed } = splitSkillRequests(items);
    expect(pending.map((r) => r.id)).toEqual(['new', 'old']);
    expect(processed.map((r) => r.id)).toEqual(['done-new', 'done-old']);
    expect(sortRequestsDesc(items).map((r) => r.id)).toEqual(['done-new', 'done-old', 'new', 'old']);
  });

  it('formats pending counts and status/decider/requester labels', () => {
    expect(formatPendingCount(0)).toBe('0');
    expect(formatPendingCount(99)).toBe('99');
    expect(formatPendingCount(100)).toBe('99+');
    expect(requestStatusKey('approved')).toBe('team.skillRequests.status.approved');
    expect(requestStatusKey('bogus' as never)).toBe('team.skillRequests.status.pending');
    expect(requestDecider(request({ decided_by_kind: 'user' }))).toEqual({ kind: 'user' });
    expect(requestDecider(request({ decided_by_kind: 'lead', decided_by_name: 'Lead AI' }))).toEqual({
      kind: 'lead',
      name: 'Lead AI',
    });
    expect(requestDecider(request())).toEqual({ kind: 'unknown' });
    expect(
      requesterDisplayName(request({ requester_slot_id: 'sa_abcdef', requester_name: 'Alice' }), () => 'Ignored')
    ).toBe('Alice');
    expect(requesterDisplayName(request({ requester_slot_id: 'sa_abcdef' }), () => 'Resolved')).toBe('Resolved');
    expect(requesterDisplayName(request({ requester_slot_id: 'sa_abcdef' }))).toBe('sa_abc');
  });
});

describe('skill request error classification (409/410/403/404/422)', () => {
  it('maps decision errors per P5-1064 §9.5', () => {
    expect(classifySkillRequestError(httpError(409, 'TEAM_SKILL_REQUEST_ALREADY_DECIDED'))).toMatchObject({
      kind: 'already-handled',
      retryable: false,
    });
    expect(classifySkillRequestError(httpError(409, 'CONFLICT'))).toMatchObject({ kind: 'already-handled' });
    expect(classifySkillRequestError(httpError(410, ''))).toMatchObject({ kind: 'expired', retryable: false });
    expect(classifySkillRequestError(httpError(422, 'TEAM_SKILL_UNKNOWN', { unknown_skills: ['gone'] }))).toMatchObject(
      {
        kind: 'unknown-skill',
        unknownSkills: ['gone'],
        retryable: false,
      }
    );
    expect(classifySkillRequestError(httpError(403, 'FORBIDDEN'))).toMatchObject({
      kind: 'forbidden',
      retryable: false,
    });
    expect(classifySkillRequestError(httpError(404, 'TEAM_SKILL_REQUEST_NOT_FOUND'))).toMatchObject({
      kind: 'not-found',
      retryable: false,
    });
    expect(classifySkillRequestError(httpError(409, 'TEAM_MEMBER_REMOVING'))).toMatchObject({
      kind: 'unavailable',
      retryable: false,
    });
    expect(classifySkillRequestError(httpError(500, 'INTERNAL'))).toMatchObject({
      kind: 'error',
      retryable: true,
    });
    expect(classifySkillRequestError(new Error('network down'))).toMatchObject({
      kind: 'error',
      retryable: true,
      detail: 'network down',
    });
  });

  it('maps mutation errors: 403 forbidden, 404/409 stale, others retryable', () => {
    expect(classifySkillMutationError(httpError(403, 'FORBIDDEN'))).toMatchObject({
      kind: 'forbidden',
      retryable: false,
    });
    expect(classifySkillMutationError(httpError(404, 'NOT_FOUND'))).toMatchObject({ kind: 'stale', retryable: false });
    expect(classifySkillMutationError(httpError(409, 'CONFLICT'))).toMatchObject({ kind: 'stale', retryable: false });
    expect(classifySkillMutationError(httpError(500, 'INTERNAL'))).toMatchObject({
      kind: 'retryable',
      retryable: true,
    });
    expect(classifySkillMutationError(new Error('offline'))).toMatchObject({ kind: 'retryable', retryable: true });
  });
});

describe('computePanelPosition', () => {
  const panel = { width: 320, height: 420 };
  const viewport = { width: 1024, height: 768 };

  it('anchors below the trigger in LTR and clamps to the viewport', () => {
    expect(computePanelPosition({ left: 100, right: 180, top: 50, bottom: 76 }, panel, viewport, false)).toEqual({
      left: 100,
      top: 82,
    });
    const clamped = computePanelPosition({ left: 950, right: 1010, top: 50, bottom: 76 }, panel, viewport, false);
    expect(clamped.left).toBe(1024 - 320 - 8);
  });

  it('anchors to the trigger right edge in RTL', () => {
    expect(computePanelPosition({ left: 700, right: 780, top: 50, bottom: 76 }, panel, viewport, true).left).toBe(460);
  });

  it('flips above when below would overflow and falls back when the anchor is missing', () => {
    const flipped = computePanelPosition({ left: 100, right: 180, top: 500, bottom: 526 }, panel, viewport, false);
    expect(flipped.top).toBe(500 - 6 - 420);
    expect(flipped.top).toBeGreaterThanOrEqual(8);
    expect(computePanelPosition(null, panel, viewport, false)).toEqual({ left: 8, top: 60 });
  });
});

describe('team skill wire mappers (P5-1064 §9.5 + legacy tolerance)', () => {
  it('normalizes a P5-1064 request', () => {
    const mapped = fromBackendSkillRequest({
      id: 'r1',
      team_id: 't1',
      requester_slot_id: 's1',
      requester_name: 'Alice',
      skills: ['cron', 'cron', ' pdf '],
      reason: 'need it',
      status: 'pending',
      created_at: 10,
      updated_at: 11,
      decided_at: 12,
      decided_by_kind: 'lead',
      decided_by_slot_id: 'lead-1',
      decided_by_name: 'Lead',
      decision_reason: 'ok',
      applied_skills: ['cron'],
      already_present_skills: ['pdf'],
    });
    expect(mapped).toEqual({
      id: 'r1',
      team_id: 't1',
      requester_slot_id: 's1',
      requester_name: 'Alice',
      skills: ['cron', 'pdf'],
      reason: 'need it',
      status: 'pending',
      created_at: 10,
      updated_at: 11,
      decided_at: 12,
      decided_by_kind: 'lead',
      decided_by_slot_id: 'lead-1',
      decided_by_name: 'Lead',
      decision_reason: 'ok',
      applied_skills: ['cron'],
      already_present_skills: ['pdf'],
    });
  });

  it('tolerates the earlier P5-1063 draft shape (skill_name / decided_by slot)', () => {
    const mapped = fromBackendSkillRequest({
      id: 'r2',
      team_id: 't1',
      requester_slot_id: 's2',
      skill_name: 'again',
      status: 'approved',
      decided_by: 'lead-slot',
      created_at: 5,
    });
    expect(mapped.skills).toEqual(['again']);
    expect(mapped.decided_by_kind).toBe('lead');
    expect(mapped.decided_by_slot_id).toBe('lead-slot');
    expect(mapped.status).toBe('approved');
  });

  it('normalizes list and decision responses', () => {
    const list = fromBackendSkillRequestList({
      requests: [
        { id: 'a', team_id: 't1', requester_slot_id: 's', skills: ['x'], status: 'pending', created_at: 1 },
        { id: 'b', team_id: 't1', requester_slot_id: 's', skills: ['y'], status: 'approved', created_at: 2 },
      ],
      pending_count: 7,
    });
    expect(list.requests).toHaveLength(2);
    expect(list.pending_count).toBe(7);

    const legacyList = fromBackendSkillRequestList({
      items: [{ id: 'c', team_id: 't1', requester_slot_id: 's', skill_name: 'z', status: 'pending', created_at: 3 }],
    });
    expect(legacyList.requests[0].skills).toEqual(['z']);
    expect(legacyList.pending_count).toBe(1);

    const decision = fromBackendSkillRequestDecision({
      request: { id: 'a', team_id: 't1', requester_slot_id: 's', skills: ['x'], status: 'approved', created_at: 1 },
      applied: ['x'],
      already_present: [],
      member_skills: ['x', 'y'],
      assigned_skills: ['x'],
    });
    expect(decision.request.status).toBe('approved');
    expect(decision.applied).toEqual(['x']);
    expect(decision.member_skills).toEqual(['x', 'y']);
    expect(decision.assigned_skills).toEqual(['x']);
  });

  it('normalizes assistant skills and agent-skills mutation responses', () => {
    const assistant = fromBackendAssistant({
      slot_id: 's1',
      conversation_id: 'c1',
      role: 'teammate',
      assistant_backend: 'claude',
      assistant_name: 'Worker',
      status: 'idle',
      context_reset: { supported: true, availability: 'ready' },
      skills: [{ name: 'cron', source: 'team' }, 'pdf', { name: 'bad', source: 'weird' }],
    });
    expect(assistant.skills).toEqual([
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'assistant_default' },
      { name: 'bad', source: 'assistant_default' },
    ]);
    expect(
      fromBackendAssistant({
        slot_id: 's1',
        conversation_id: 'c1',
        role: 'teammate',
        assistant_backend: 'claude',
        assistant_name: 'Worker',
        status: 'idle',
        context_reset: { supported: true, availability: 'ready' },
      }).skills
    ).toBeUndefined();

    expect(fromBackendAgentSkillsResponse({ skills: ['cron', 'pdf'], assigned_skills: ['cron'] })).toEqual([
      { name: 'cron', source: 'team' },
      { name: 'pdf', source: 'assistant_default' },
    ]);
    expect(fromBackendAgentSkillsResponse({ skills: [{ name: 'cron', source: 'team' }], assigned_skills: [] })).toEqual(
      [{ name: 'cron', source: 'team' }]
    );
    expect(fromBackendAgentSkillsResponse({})).toBeUndefined();
  });
});

describe('skill assignment helpers (P5-1761)', () => {
  it('exposes the backend per-call limit of 20', () => {
    expect(MAX_SKILLS_PER_ASSIGN).toBe(20);
  });

  it('lists catalog entries a member does not own yet, excluding auto-inject entries, sorted by name', () => {
    const catalog = [
      { name: 'zeta', description: 'Zeta tool' },
      { name: 'cron', description: 'Run cron jobs' },
      { name: 'alpha', description: 'Alpha tool' },
      { name: 'auto-skill', description: 'Auto', auto_inject: true },
      { name: 'pdf', description: 'PDF' },
      { name: 'alpha', description: 'Duplicate alpha' },
      { name: '  spaced  ', description: 'Spaced' },
    ];
    const memberSkills = [
      { name: 'cron', source: 'team' as const },
      { name: 'pdf', source: 'assistant_default' as const },
      { name: 'xlsx', source: 'auto_inject' as const },
    ];
    const available = availableSkillsForMember(catalog, memberSkills);
    expect(available.map((entry) => entry.name)).toEqual(['alpha', 'spaced', 'zeta']);
    expect(available[0].description).toBe('Alpha tool');
  });

  it('handles empty / unknown member skills and an empty catalog', () => {
    expect(availableSkillsForMember([], undefined)).toEqual([]);
    expect(availableSkillsForMember([{ name: 'alpha' }], undefined).map((entry) => entry.name)).toEqual(['alpha']);
    expect(availableSkillsForMember([{ name: 'auto', auto_inject: true }], undefined)).toEqual([]);
  });

  it('maps assign errors: forbidden / stale / unknown-skill / limit / retryable / failed', () => {
    expect(classifySkillAssignError(new Error('offline'))).toMatchObject({ kind: 'retryable', retryable: true });
    expect(classifySkillAssignError(httpError(401, 'UNAUTHORIZED'))).toMatchObject({
      kind: 'forbidden',
      retryable: false,
    });
    expect(classifySkillAssignError(httpError(403, 'FORBIDDEN'))).toMatchObject({
      kind: 'forbidden',
      retryable: false,
    });
    expect(classifySkillAssignError(httpError(404, 'NOT_FOUND'))).toMatchObject({ kind: 'stale', retryable: false });
    expect(classifySkillAssignError(httpError(409, 'TEAM_MEMBER_REMOVING'))).toMatchObject({
      kind: 'stale',
      retryable: false,
    });
    expect(classifySkillAssignError(httpError(422, 'TEAM_SKILL_UNKNOWN', { unknown_skills: ['alpha'] }))).toMatchObject(
      { kind: 'unknown-skill', retryable: false, unknownSkills: ['alpha'] }
    );
    expect(classifySkillAssignError(httpError(422, '', { unknown_skills: ['beta'] }))).toMatchObject({
      kind: 'unknown-skill',
      unknownSkills: ['beta'],
    });
    expect(classifySkillAssignError(httpError(422, 'TEAM_SKILL_UNSUPPORTED'))).toMatchObject({
      kind: 'failed',
      retryable: false,
    });
    expect(
      classifySkillAssignError(httpError(400, '', undefined, 'at most 20 skills are allowed per add/remove list'))
    ).toMatchObject({ kind: 'limit', retryable: false });
    expect(
      classifySkillAssignError(httpError(400, '', undefined, 'at least one of add or remove must be non-empty'))
    ).toMatchObject({ kind: 'failed', retryable: false });
    expect(classifySkillAssignError(httpError(500, 'INTERNAL'))).toMatchObject({ kind: 'retryable', retryable: true });
    expect(classifySkillAssignError(httpError(503, 'INTERNAL'))).toMatchObject({ kind: 'retryable', retryable: true });
  });
});
