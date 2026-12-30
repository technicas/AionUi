/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import type { TeamMentionMember } from '@/common/types/team/teamTypes';
import { filterTeamMentionMembers } from '@/renderer/utils/chat/teamMention';
import {
  buildAtSessionInsertion,
  getActiveAtSessionQuery,
  getAllAtSessionQueries,
} from '@/renderer/utils/chat/atSessionQuery';

const MEMBERS: TeamMentionMember[] = [
  { slot_id: 'slot-lead', conversation_id: 'conv-lead', name: 'Lead', role: 'leader', backend: 'claude' },
  { slot_id: 'slot-a', conversation_id: 'conv-a', name: 'Aion Backend', role: 'teammate', backend: 'aionrs' },
  { slot_id: 'slot-b', conversation_id: 'conv-b', name: 'Engineer', role: 'teammate', backend: 'codex' },
  { slot_id: 'slot-dup', conversation_id: 'conv-dup', name: 'Engineer', role: 'teammate', backend: 'claude' },
];

describe('filterTeamMentionMembers (REQ-027 A)', () => {
  it('lists the roster in order, excluding the current conversation, as SessionMentionTarget-compatible items', () => {
    const items = filterTeamMentionMembers(MEMBERS, 'conv-a', '');
    expect(items.map((item) => item.id)).toEqual(['slot-lead', 'slot-b', 'slot-dup']);
    expect(items[0]).toMatchObject({
      id: 'slot-lead',
      name: 'Lead',
      role: 'leader',
      backend: 'claude',
      modified_at: 0,
    });
    // Same-name members each stay selectable under their own slot id.
    expect(items[1]).toMatchObject({ id: 'slot-b', name: 'Engineer', role: 'teammate', backend: 'codex' });
    expect(items[2]).toMatchObject({ id: 'slot-dup', name: 'Engineer', role: 'teammate', backend: 'claude' });
  });

  it('filters by case-insensitive name substring after trimming the query', () => {
    expect(filterTeamMentionMembers(MEMBERS, 'conv-lead', '  BACKEND ').map((item) => item.id)).toEqual(['slot-a']);
    expect(filterTeamMentionMembers(MEMBERS, 'conv-lead', 'eng').map((item) => item.id)).toEqual([
      'slot-b',
      'slot-dup',
    ]);
    expect(filterTeamMentionMembers(MEMBERS, 'conv-lead', 'zzz')).toEqual([]);
  });

  it('does not match role or backend labels', () => {
    expect(filterTeamMentionMembers(MEMBERS, 'conv-lead', 'claude')).toEqual([]);
    expect(filterTeamMentionMembers(MEMBERS, 'conv-lead', 'leader')).toEqual([]);
    expect(filterTeamMentionMembers(MEMBERS, 'conv-lead', 'teammate')).toEqual([]);
  });

  it('handles an empty roster or an unknown current conversation', () => {
    expect(filterTeamMentionMembers([], 'conv-a', '')).toEqual([]);
    expect(filterTeamMentionMembers(MEMBERS, 'conv-not-in-roster', '').map((item) => item.id)).toEqual([
      'slot-lead',
      'slot-a',
      'slot-b',
      'slot-dup',
    ]);
  });
});

describe('team mention tokens reuse the session mention escaping', () => {
  it('round-trips a member name with a space through buildAtSessionInsertion', () => {
    const token = buildAtSessionInsertion('Aion Backend');
    expect(token).toBe('@@Aion\\ Backend');
    const text = `please ${token} check`;
    expect(getAllAtSessionQueries(text).map((query) => query.query)).toEqual(['Aion Backend']);
    expect(getActiveAtSessionQuery(`${token} `, token.length)?.query).toBe('Aion Backend');
  });
});
