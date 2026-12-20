/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { getTeammateSenderKey, normalizeTimelineSenderGroups } from '@/renderer/pages/team/utils/teamTimelineGrouping';

type TestItem = {
  id: string;
  type: string;
  position?: string;
  content?: unknown;
  created_at: number;
};

const lead = (id: string, created_at: number, extraContent: Record<string, unknown> = {}): TestItem => ({
  id,
  type: 'text',
  position: 'left',
  created_at,
  content: {
    content: id,
    teammateMessage: true,
    senderName: '项目Lead',
    senderConversationId: 'lead-conv',
    ...extraContent,
  },
});

const otherSender = (id: string, created_at: number): TestItem => ({
  id,
  type: 'text',
  position: 'left',
  created_at,
  content: { content: id, teammateMessage: true, senderName: 'Other', senderConversationId: 'other-conv' },
});

const todo = (id: string, created_at: number): TestItem => ({
  id: `turn-todo:${id}`,
  type: 'turn_todo',
  created_at,
});

const activity = (id: string, created_at: number): TestItem => ({
  id: `turn-activity:${id}`,
  type: 'turn_activity',
  created_at,
});

const memberAnswer = (id: string, created_at: number): TestItem => ({
  id,
  type: 'text',
  position: 'left',
  created_at,
  content: { content: id },
});

const ids = (items: TestItem[]): string[] => items.map((item) => item.id);

describe('normalizeTimelineSenderGroups (BUG-159)', () => {
  it('moves a turn_activity item after a contiguous run from the same sender', () => {
    const input = [
      lead('lead-notice', 100),
      activity('turn-1', 110),
      lead('lead-prompt', 150),
      lead('lead-extra', 160),
      memberAnswer('member-answer', 200),
    ];
    expect(ids(normalizeTimelineSenderGroups(input))).toEqual([
      'lead-notice',
      'lead-prompt',
      'lead-extra',
      'turn-activity:turn-1',
      'member-answer',
    ]);
  });

  it('does not move when a member-visible answer sits between the activity and the next lead message', () => {
    const input = [
      lead('lead-notice', 100),
      activity('turn-1', 110),
      memberAnswer('member-answer', 140),
      lead('lead-prompt', 150),
    ];
    const out = normalizeTimelineSenderGroups(input);
    expect(ids(out)).toEqual(['lead-notice', 'turn-activity:turn-1', 'member-answer', 'lead-prompt']);
    expect(out).toBe(input);
  });

  it('does not move across a different sender or other non-teammate item', () => {
    const input = [lead('lead-notice', 100), activity('turn-1', 110), otherSender('other-msg', 150)];
    const out = normalizeTimelineSenderGroups(input);
    expect(ids(out)).toEqual(['lead-notice', 'turn-activity:turn-1', 'other-msg']);
    expect(out).toBe(input);

    const toolLike = { id: 'tool-summary', type: 'tool_summary', created_at: 150 };
    const withTool = [lead('lead-notice', 100), activity('turn-1', 110), toolLike];
    expect(ids(normalizeTimelineSenderGroups(withTool) as TestItem[])).toEqual([
      'lead-notice',
      'turn-activity:turn-1',
      'tool-summary',
    ]);
  });

  it('keeps multiple contiguous activity items together and preserves their order', () => {
    const input = [
      lead('lead-notice', 100),
      activity('turn-1', 110),
      activity('turn-2', 120),
      lead('lead-prompt', 150),
    ];
    expect(ids(normalizeTimelineSenderGroups(input))).toEqual([
      'lead-notice',
      'lead-prompt',
      'turn-activity:turn-1',
      'turn-activity:turn-2',
    ]);
  });

  it('handles repeated sender/activity runs in one pass and is idempotent', () => {
    const input = [
      lead('lead-1', 100),
      activity('turn-1', 110),
      lead('lead-2', 120),
      activity('turn-2', 130),
      lead('lead-3', 140),
      memberAnswer('answer', 200),
    ];
    const once = normalizeTimelineSenderGroups(input);
    expect(ids(once)).toEqual(['lead-1', 'lead-2', 'lead-3', 'turn-activity:turn-1', 'turn-activity:turn-2', 'answer']);
    const twice = normalizeTimelineSenderGroups(once);
    expect(twice).toBe(once);
  });

  it('returns the input unchanged when there is no activity or no teammate message', () => {
    const plain = [lead('lead-notice', 100), memberAnswer('answer', 200)];
    expect(normalizeTimelineSenderGroups(plain)).toBe(plain);

    const onlyActivity = [activity('turn-1', 110), memberAnswer('answer', 200)];
    expect(normalizeTimelineSenderGroups(onlyActivity)).toBe(onlyActivity);
  });

  it('falls back to senderName when senderConversationId is absent and excludes team_system', () => {
    const fallbackLead = (id: string, created_at: number): TestItem => ({
      id,
      type: 'text',
      position: 'left',
      created_at,
      content: { content: id, teammateMessage: true, senderName: 'FallbackLead' },
    });
    expect(getTeammateSenderKey(fallbackLead('a', 1))).toBe('name:FallbackLead');
    expect(
      getTeammateSenderKey({
        id: 'sys',
        type: 'text',
        position: 'left',
        content: { content: 'sys', teammateMessage: true, senderName: 'team_system' },
      })
    ).toBeUndefined();
    expect(
      ids(
        normalizeTimelineSenderGroups([
          fallbackLead('notice', 100),
          activity('turn-1', 110),
          fallbackLead('prompt', 150),
        ])
      )
    ).toEqual(['notice', 'prompt', 'turn-activity:turn-1']);
  });

  describe('normalizeTimelineSenderGroups (REQ-043 turn_todo)', () => {
    it('moves a turn_todo item past a contiguous same-sender run and keeps turn_todo/turn_activity together', () => {
      const input = [
        lead('lead-notice', 100),
        todo('turn-1', 110),
        activity('turn-1', 115),
        lead('lead-prompt', 150),
        lead('lead-extra', 160),
        memberAnswer('member-answer', 200),
      ];
      expect(ids(normalizeTimelineSenderGroups(input))).toEqual([
        'lead-notice',
        'lead-prompt',
        'lead-extra',
        'turn-todo:turn-1',
        'turn-activity:turn-1',
        'member-answer',
      ]);
    });

    it('does not move a turn_todo item across a non-teammate or different sender item', () => {
      const input = [lead('lead-notice', 100), todo('turn-1', 110), otherSender('other-msg', 150)];
      const out = normalizeTimelineSenderGroups(input);
      expect(ids(out)).toEqual(['lead-notice', 'turn-todo:turn-1', 'other-msg']);
      expect(out).toBe(input);
    });
  });
});
