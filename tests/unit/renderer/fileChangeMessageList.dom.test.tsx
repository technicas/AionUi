/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * MessageList integration for REQ-047 Phase 2 file-change cards: classic mode
 * replacement/split, activity-summary visibility/order, no tail swallowing and
 * legacy WriteFile file_summary regression.
 */

import React, { type PropsWithChildren } from 'react';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageText, TMessage } from '@/common/chat/chatLib';
import type { TurnActivity } from '@/common/chat/turnActivity';
import {
  MessageListLoadingProvider,
  MessageListProvider,
  MessagePaginationProvider,
} from '@/renderer/pages/conversation/Messages/hooks';
import MessageList from '@/renderer/pages/conversation/Messages/MessageList';

const state = vi.hoisted(() => ({
  mode: 'classic' as 'classic' | 'activity',
  activities: {} as Record<string, TurnActivity>,
  listeners: new Set<() => void>(),
}));

const setDisplayMode = (next: 'classic' | 'activity') => {
  state.mode = next;
  for (const listener of state.listeners) listener();
};

vi.mock('@/renderer/hooks/chat/useSessionDisplayMode', async () => {
  const ReactModule = await import('react');
  return {
    normalizeSessionDisplayMode: (value: unknown) => (value === 'activity' ? 'activity' : 'classic'),
    resolveSessionDisplayMode: (value: unknown) => (value === 'activity' ? 'activity' : 'classic'),
    useSessionDisplayMode: () => {
      const mode = ReactModule.useSyncExternalStore(
        (callback: () => void) => {
          state.listeners.add(callback);
          return () => state.listeners.delete(callback);
        },
        () => state.mode
      );
      return [mode, (next: 'classic' | 'activity') => setDisplayMode(next)];
    },
  };
});

vi.mock('@/renderer/pages/conversation/Messages/hooks/useTurnActivities', () => ({
  useTurnActivities: () => ({
    activities: state.activities,
    activityList: Object.values(state.activities),
    getTurnActivities: async () => [],
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
  }),
}));

vi.mock('react-router-dom', () => ({
  useLocation: () => ({ key: 'location-key', state: {} }),
}));

vi.mock('@arco-design/web-react', () => ({
  Image: {
    PreviewGroup: ({ children }: PropsWithChildren) => <>{children}</>,
  },
  Button: ({ children, type: _type, size: _size, ...rest }: PropsWithChildren<Record<string, unknown>>) => (
    <button type='button' {...rest}>
      {children}
    </button>
  ),
}));

vi.mock('@icon-park/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@icon-park/react')>();
  return { ...actual, Down: () => <span>down</span> };
});

vi.mock('@/renderer/hooks/context/ConversationContext', () => ({
  useConversationContextSafe: () => ({ conversation_id: 'conversation-1', type: 'aionrs', workspace: '/ws' }),
}));

vi.mock('@/renderer/pages/team/hooks/TeamPermissionContext', () => ({
  useTeamPermission: () => null,
}));

vi.mock('@/renderer/pages/conversation/runtime/useConversationRuntimeView', () => ({
  useConversationRuntimeView: () => ({ isProcessing: false }),
}));

vi.mock('@/renderer/pages/conversation/Messages/artifacts', () => ({
  useConversationArtifacts: () => [],
}));

vi.mock('@/renderer/pages/conversation/Messages/useAutoScroll', () => ({
  useAutoScroll: () => ({
    handleScrollerRef: () => {},
    handleContentRef: () => {},
    handleScroll: () => {},
    handleWheel: () => {},
    handlePointerDown: () => {},
    showScrollButton: false,
    scrollToBottom: () => {},
    scrollElementIntoView: () => {},
    hideScrollButton: () => {},
  }),
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageText', () => ({
  default: ({ message }: { message: IMessageText }) => (
    <div data-testid={`msgtext-${message.id}`}>{message.content.content}</div>
  ),
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageThinking', () => ({
  default: ({ message }: { message: TMessage }) => <div data-testid={`thinking-${message.id}`}>thinking</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageToolCall', () => ({
  default: ({ message }: { message: TMessage }) => <div data-testid={`tool-${message.id}`}>tool_call</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageToolGroup', () => ({
  default: ({ message }: { message: TMessage }) => <div data-testid={`toolgroup-${message.id}`}>tool_group</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessagePermission', () => ({
  default: ({ message }: { message: TMessage }) => <div data-testid={`permission-${message.id}`}>permission</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/acp/MessageAcpPermission', () => ({
  default: () => <div>acp_permission</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/acp/MessageAcpToolCall', () => ({
  default: ({ message }: { message: TMessage }) => <div data-testid={`acp-${message.id}`}>acp_tool_call</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/acp/MessageAcpTerminalOutput', () => ({
  default: () => <div>acp_terminal_output</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/MessageQuestion', () => ({
  default: () => <div>question</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageAgentStatus', () => ({
  default: () => <div>agent_status</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageTips', () => ({
  default: () => <div>tips</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageCronTrigger', () => ({
  default: () => <div>cron_trigger</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageSkillSuggest', () => ({
  default: () => <div>skill_suggest</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageToolGroupSummary', () => ({
  default: ({ messages }: { messages: Array<unknown> }) => {
    const labels = messages.map((message) => {
      const m = message as { id: string; content?: Array<{ name?: string }> };
      if (Array.isArray(m.content)) return m.content.map((item) => item.name ?? '?').join('+');
      return m.id;
    });
    return <div data-testid='tool-summary'>{labels.join(',')}</div>;
  },
}));

vi.mock('@/renderer/pages/conversation/Messages/MessageFileChanges', () => ({
  __esModule: true,
  default: ({ diffsChanges }: { diffsChanges?: unknown[] }) => (
    <div data-testid='file-changes' data-file-count={diffsChanges?.length ?? 0}>
      file_changes
    </div>
  ),
  parseDiff: vi.fn((diff: string, name: string) => ({
    file_name: name,
    fullPath: name,
    insertions: 1,
    deletions: 0,
    diff,
  })),
}));

vi.mock('@/renderer/pages/conversation/Messages/FileChangeCard', () => ({
  default: ({ summary, tool }: { summary: { result: string; files: Array<{ path: string }> }; tool?: string }) => (
    <div
      data-testid='file-change-card-stub'
      data-result={summary.result}
      data-count={summary.files.length}
      data-tool={tool ?? ''}
    >
      {summary.files.map((file) => file.path).join(',')}
    </div>
  ),
}));

vi.mock('@/renderer/pages/conversation/Messages/components/SelectionReplyButton', () => ({
  default: () => null,
}));

const fileChanges = (result = 'applied', paths = ['/ws/a.ts', '/ws/b.ts']) => ({
  result,
  files: paths.map((path) => ({ path, op: 'update', status: 'applied', added: 1, removed: 0 })),
});

function makeMessages(): TMessage[] {
  return [
    {
      id: 'user-1',
      msg_id: 'user-msg',
      conversation_id: 'conversation-1',
      type: 'text',
      position: 'right',
      content: { content: 'patch it' },
      created_at: 100,
    },
    {
      id: 'msg-apply',
      msg_id: 'turn-1',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      position: 'left',
      content: { call_id: 'call-apply', name: 'ApplyPatch', status: 'completed', file_changes: fileChanges() },
      created_at: 200,
    },
    {
      id: 'msg-bash',
      msg_id: 'turn-1',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      position: 'left',
      content: { call_id: 'call-bash', name: 'Bash', status: 'completed' },
      created_at: 250,
    },
    {
      id: 'msg-group',
      msg_id: 'turn-1',
      conversation_id: 'conversation-1',
      type: 'tool_group',
      position: 'left',
      content: [
        { call_id: 'call-read', name: 'Read', status: 'Success', render_output_as_markdown: false },
        {
          call_id: 'call-group-apply',
          name: 'ApplyPatch',
          status: 'Success',
          render_output_as_markdown: false,
          file_changes: fileChanges('partial', ['/ws/c.ts']),
        },
      ],
      created_at: 300,
    },
    {
      id: 'msg-answer',
      msg_id: 'turn-1',
      conversation_id: 'conversation-1',
      type: 'text',
      position: 'left',
      content: { content: 'done' },
      created_at: 500,
    },
  ] as unknown as TMessage[];
}

function Wrapper({ children, list }: PropsWithChildren<{ list: TMessage[] }>): JSX.Element {
  return (
    <MessageListLoadingProvider value={false}>
      <MessagePaginationProvider
        value={{ hasMoreBefore: false, hasMoreAfter: false, isLoadingBefore: false, isLoadingAnchor: false }}
      >
        <MessageListProvider value={list}>{children}</MessageListProvider>
      </MessagePaginationProvider>
    </MessageListLoadingProvider>
  );
}

beforeEach(() => {
  state.mode = 'classic';
  state.activities = {};
  state.listeners.clear();
});

describe('MessageList file-change cards (classic mode)', () => {
  it('replaces the tool row with a card and splits mixed tool_group items', () => {
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={makeMessages()}>{children}</Wrapper> });

    const cards = screen.getAllByTestId('file-change-card-stub');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveAttribute('data-result', 'applied');
    expect(cards[0]).toHaveAttribute('data-count', '2');
    expect(cards[0]).toHaveAttribute('data-tool', 'ApplyPatch');
    expect(cards[1]).toHaveAttribute('data-result', 'partial');
    expect(cards[1]).toHaveAttribute('data-count', '1');

    // ApplyPatch tool_call is replaced by the card (no generic tool row).
    expect(screen.queryByTestId('tool-msg-apply')).not.toBeInTheDocument();
    // Mixed tool_group keeps its non-file item in the tool summary (split into
    // its own summary alongside the Bash tool_call).
    const summaries = screen.getAllByTestId('tool-summary').map((node) => node.textContent ?? '');
    expect(summaries.some((text) => text.includes('msg-bash'))).toBe(true);
    expect(summaries.some((text) => text.includes('Read'))).toBe(true);
  });

  it('keeps the legacy WriteFile file_summary path untouched', () => {
    const legacy = [
      {
        id: 'write-1',
        msg_id: 'turn-1',
        conversation_id: 'conversation-1',
        type: 'tool_group',
        position: 'left',
        content: [
          {
            call_id: 'call-write',
            name: 'WriteFile',
            status: 'Success',
            render_output_as_markdown: false,
            result_display: { file_name: 'notes/a.txt', file_diff: '@@ -0,0 +1 @@\n+hi' },
          },
        ],
        created_at: 200,
      },
    ] as unknown as TMessage[];
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={legacy}>{children}</Wrapper> });
    expect(screen.getByTestId('file-changes')).toHaveAttribute('data-file-count', '1');
    expect(screen.queryByTestId('file-change-card-stub')).not.toBeInTheDocument();
  });

  it('does not render a card when only free-form tool output is present', () => {
    const failed = [
      {
        id: 'msg-failed-apply',
        msg_id: 'turn-1',
        conversation_id: 'conversation-1',
        type: 'tool_call',
        position: 'left',
        content: {
          call_id: 'call-failed',
          name: 'ApplyPatch',
          status: 'completed',
          output: 'ApplyPatch failed (no files were changed): operation[0] (update): you must Read first',
        },
        created_at: 200,
      },
    ] as unknown as TMessage[];
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={failed}>{children}</Wrapper> });
    expect(screen.queryByTestId('file-change-card-stub')).not.toBeInTheDocument();
    expect(screen.getByTestId('tool-summary').textContent).toContain('msg-failed-apply');
  });
});

describe('MessageList file-change cards (activity-summary mode)', () => {
  it('keeps the card visible while the covered tool row is hidden, in timeline order', () => {
    state.mode = 'activity';
    state.activities = {
      'turn-1': {
        conversation_id: 'conversation-1',
        turn_id: 'turn-1',
        assistant_msg_id: 'msg-answer',
        started_at_ms: 150,
        status: 'done',
        revision: 2,
        header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 1 },
        blocks: [
          {
            id: 'call-apply',
            seq: 1,
            kind: 'tool_call',
            status: 'done',
            raw_name: 'ApplyPatch',
            detail_ref: { call_id: 'call-apply' },
          },
        ],
      },
    };
    const messages = makeMessages().slice(0, 2).concat(makeMessages().slice(4));
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={messages}>{children}</Wrapper> });

    expect(screen.getByTestId('turn-activity-item')).toBeInTheDocument();
    const card = screen.getByTestId('file-change-card-stub');
    expect(card).toBeInTheDocument();
    const html = screen.getByTestId('message-list-content').innerHTML;
    expect(html.indexOf('msgtext-user-1')).toBeLessThan(html.indexOf('turn-activity-item'));
    expect(html.indexOf('turn-activity-item')).toBeLessThan(html.indexOf('file-change-card-stub'));
    expect(html.indexOf('file-change-card-stub')).toBeLessThan(html.indexOf('msgtext-msg-answer'));
  });

  it('does not swallow the card into a truncated activity tail', () => {
    state.mode = 'activity';
    state.activities = {
      'turn-1': {
        conversation_id: 'conversation-1',
        turn_id: 'turn-1',
        assistant_msg_id: 'msg-answer',
        started_at_ms: 150,
        status: 'done',
        revision: 2,
        truncated: true,
        header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 1 },
        blocks: [
          {
            id: 'think-1',
            seq: 1,
            kind: 'thinking',
            status: 'done',
            detail_ref: { message_id: 'msg-think' },
          },
        ],
      },
    };
    const messages = [
      {
        id: 'user-1',
        msg_id: 'user-msg',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'right',
        content: { content: 'patch it' },
        created_at: 100,
      },
      {
        id: 'msg-think',
        msg_id: 'turn-1',
        conversation_id: 'conversation-1',
        type: 'thinking',
        position: 'left',
        content: { content: 'thinking' },
        created_at: 200,
      },
      {
        id: 'msg-apply',
        msg_id: 'turn-1',
        conversation_id: 'conversation-1',
        type: 'tool_call',
        position: 'left',
        content: { call_id: 'call-apply', name: 'ApplyPatch', status: 'completed', file_changes: fileChanges() },
        created_at: 300,
      },
      {
        id: 'msg-bash',
        msg_id: 'turn-1',
        conversation_id: 'conversation-1',
        type: 'tool_call',
        position: 'left',
        content: { call_id: 'call-bash', name: 'Bash', status: 'completed' },
        created_at: 350,
      },
      {
        id: 'msg-answer',
        msg_id: 'turn-1',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'left',
        content: { content: 'done' },
        created_at: 400,
      },
    ] as unknown as TMessage[];
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={messages}>{children}</Wrapper> });

    const tail = screen.getByTestId('turn-activity-tail');
    expect(within(tail).queryByTestId('file-change-card-stub')).not.toBeInTheDocument();
    expect(within(tail).getByTestId('tool-summary').textContent).toContain('msg-bash');
    expect(screen.getByTestId('file-change-card-stub')).toBeInTheDocument();
  });

  it('re-renders the card when switching between classic and activity modes', () => {
    const { rerender } = render(<MessageList />, {
      wrapper: ({ children }) => <Wrapper list={makeMessages()}>{children}</Wrapper>,
    });
    expect(screen.getAllByTestId('file-change-card-stub')).toHaveLength(2);

    state.mode = 'activity';
    rerender(<MessageList />);
    // No activity snapshot exists: classic rows stay (fallback), cards remain.
    expect(screen.getAllByTestId('file-change-card-stub')).toHaveLength(2);
  });
});
