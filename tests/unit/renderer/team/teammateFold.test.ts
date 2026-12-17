/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import type { IMessageText } from '@/common/chat/chatLib';
import {
  TEAMMATE_FOLD_THRESHOLD,
  buildTeammateExcerpt,
  collectFoldableTeammateIds,
  hasBlockMarkdown,
  isCollapsibleTeammateMessage,
  isTeammateFoldPending,
  teammateFoldBodyId,
  type TeammateFoldCandidate,
} from '@/renderer/pages/conversation/Messages/utils/teammateFold';

const teammate = (
  content: string,
  overrides: Partial<IMessageText> = {},
  contentOverrides: Partial<IMessageText['content']> = {}
): TeammateFoldCandidate => ({
  id: 'msg-1',
  type: 'text',
  position: 'left',
  status: 'finish',
  ...overrides,
  content: {
    content,
    teammateMessage: true,
    senderName: 'Agent A',
    senderConversationId: 'agent-a',
    ...contentOverrides,
  },
});

describe('teammateFold (REQ-039)', () => {
  it('keeps plain single-line replies at or below 96 chars and folds at 97', () => {
    expect(TEAMMATE_FOLD_THRESHOLD).toBe(96);
    expect(isCollapsibleTeammateMessage(teammate('a'.repeat(96)))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('a'.repeat(97)))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('中'.repeat(96)))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('中'.repeat(97)))).toBe(true);
  });

  it('folds short text that contains a newline or block-level Markdown', () => {
    expect(isCollapsibleTeammateMessage(teammate('first line\nsecond line'))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('# Title\nbody'))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('- item one\n- item two'))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('1. step one'))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('> quoted line'))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('```ts\nconst a = 1;\n```'))).toBe(true);
    expect(isCollapsibleTeammateMessage(teammate('| a | b |\n| - | - |\n| 1 | 2 |'))).toBe(true);
  });

  it('never folds team_system notices, non-teammate rows, or right-side messages', () => {
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), {}, { senderName: 'team_system' }))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), {}, { teammateMessage: false }))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), { position: 'right' }))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), { type: 'thinking' }))).toBe(false);
  });

  it('never folds pending or work (incomplete) messages', () => {
    expect(isTeammateFoldPending('pending')).toBe(true);
    expect(isTeammateFoldPending('work')).toBe(true);
    expect(isTeammateFoldPending('finish')).toBe(false);
    expect(isTeammateFoldPending(undefined)).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), { status: 'pending' }))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), { status: 'work' }))).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate('x'.repeat(200), { status: 'finish' }))).toBe(true);
  });

  it('never folds cron, JSON or attachment messages', () => {
    expect(
      isCollapsibleTeammateMessage(
        teammate(
          'x'.repeat(200),
          {},
          { cronMeta: { source: 'cron', cron_job_id: 'job', cron_job_name: 'Job', triggered_at: 1 } }
        )
      )
    ).toBe(false);
    expect(isCollapsibleTeammateMessage(teammate(JSON.stringify({ text: 'x'.repeat(200) })))).toBe(false);
    const withAttachment = 'x'.repeat(200) + '\n\n[[AION_FILES]]\n/workspace/demo/uploads/shot.png';
    expect(isCollapsibleTeammateMessage(teammate(withAttachment), '/workspace/demo')).toBe(false);
    // A generated-image marker outside the workspace stays plain text and may fold.
    expect(isCollapsibleTeammateMessage(teammate(withAttachment), '/other/workspace')).toBe(true);
  });

  it('builds a single-line excerpt from the first non-empty plain line', () => {
    expect(buildTeammateExcerpt('## 结论\n\n后续正文')).toBe('结论');
    expect(buildTeammateExcerpt('- 列表项一\n- 列表项二')).toBe('列表项一');
    expect(buildTeammateExcerpt('1. 第一步\n第二步')).toBe('第一步');
    expect(buildTeammateExcerpt('> 引用内容\n更多')).toBe('引用内容');
    expect(buildTeammateExcerpt('```md\ncode line\n```')).toBe('code line');
    expect(buildTeammateExcerpt('hello    world\nnext')).toBe('hello world');
    expect(buildTeammateExcerpt('\n\n  \n')).toBe('');
  });

  it('detects block markdown independently of length', () => {
    expect(hasBlockMarkdown('plain sentence')).toBe(false);
    expect(hasBlockMarkdown('plain sentence\nmore')).toBe(true);
    expect(hasBlockMarkdown('# heading')).toBe(true);
    expect(hasBlockMarkdown('| a | b |')).toBe(true);
  });

  it('collects foldable ids in timeline order, descending into tail groups', () => {
    const items: TeammateFoldCandidate[] = [
      teammate('short', { id: 'short-1' }),
      teammate('x'.repeat(120), { id: 'long-1' }),
      { id: 'tail-1', type: 'turn_activity_tail', items: [teammate('y'.repeat(120), { id: 'long-tail' })] },
      teammate('z'.repeat(120), { id: 'long-2' }),
      { id: 'think-1', type: 'thinking', content: { content: 'x'.repeat(200) } as IMessageText['content'] },
    ];
    expect(collectFoldableTeammateIds(items)).toEqual(['long-1', 'long-tail', 'long-2']);
  });

  it('builds a stable DOM body id', () => {
    expect(teammateFoldBodyId('msg:1/a b')).toBe('teammate-fold-body-msg-1-a-b');
  });
});
