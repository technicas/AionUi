/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type PropsWithChildren } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageText, TMessage } from '@/common/chat/chatLib';
import type { TurnActivity } from '@/common/chat/turnActivity';
import {
  MessageListLoadingProvider,
  MessageListProvider,
  MessagePaginationProvider,
  useUpdateMessageList,
} from '@/renderer/pages/conversation/Messages/hooks';
import MessageList from '@/renderer/pages/conversation/Messages/MessageList';

const state = vi.hoisted(() => ({
  mode: 'classic' as 'classic' | 'activity',
  killSwitch: false,
  activities: {} as Record<string, TurnActivity>,
  lastEnabled: undefined as boolean | undefined,
  listeners: new Set<() => void>(),
}));

const autoScroll = vi.hoisted(() => ({
  pinnedToBottom: false,
  scrollToBottom: vi.fn(),
}));

vi.mock('@/renderer/hooks/chat/useSessionDisplayMode', async () => {
  const ReactModule = await import('react');
  return {
    normalizeSessionDisplayMode: (value: unknown) => (value === 'activity' ? 'activity' : 'classic'),
    resolveSessionDisplayMode: (value: unknown) =>
      state.killSwitch ? 'classic' : value === 'activity' ? 'activity' : 'classic',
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

const setDisplayMode = (next: 'classic' | 'activity') => {
  state.mode = next;
  for (const listener of state.listeners) listener();
};

vi.mock('@/renderer/pages/conversation/Messages/hooks/useTurnActivities', () => ({
  useTurnActivities: (_conversationId: string | undefined, options?: { enabled?: boolean }) => {
    state.lastEnabled = options?.enabled;
    return {
      activities: state.activities,
      activityList: Object.values(state.activities),
      getTurnActivities: async () => [],
    };
  },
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
  useConversationContextSafe: () => ({ conversation_id: 'conversation-1', type: 'aionrs' }),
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
    scrollToBottom: autoScroll.scrollToBottom,
    scrollElementIntoView: () => {},
    hideScrollButton: () => {},
    isPinnedToBottom: () => autoScroll.pinnedToBottom,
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

vi.mock('@/renderer/pages/conversation/Messages/MessageElicitation', () => ({
  default: ({ message }: { message: TMessage }) => (
    <div data-testid={`elicitation-${message.id}`} data-type={message.type}>
      elicitation
    </div>
  ),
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
  default: ({ messages: items }: { messages: Array<{ id: string }> }) => (
    <div data-testid='tool-summary'>{items.map((item) => item.id).join(',')}</div>
  ),
}));

vi.mock('@/renderer/pages/conversation/Messages/MessageFileChanges', () => ({
  __esModule: true,
  default: () => <div>file_changes</div>,
  parseDiff: vi.fn(),
}));

vi.mock('@/renderer/pages/conversation/Messages/components/SelectionReplyButton', () => ({
  default: () => null,
}));

const messages: TMessage[] = [
  {
    id: 'user-1',
    msg_id: 'user-msg',
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'right',
    content: { content: '帮我看看' },
    created_at: 100,
  },
  {
    id: 'msg-think',
    msg_id: 'turn-1',
    conversation_id: 'conversation-1',
    type: 'thinking',
    position: 'left',
    content: { content: '思考内容' },
    created_at: 200,
  },
  {
    id: 'msg-tool',
    msg_id: 'turn-1',
    conversation_id: 'conversation-1',
    type: 'tool_call',
    position: 'left',
    content: { call_id: 'call-1', name: 'Bash', status: 'completed' },
    created_at: 300,
  },
  {
    id: 'msg-group',
    msg_id: 'turn-1',
    conversation_id: 'conversation-1',
    type: 'tool_group',
    position: 'left',
    content: [{ call_id: 'call-group', name: 'Read', status: 'completed' }],
    created_at: 350,
  },
  {
    id: 'msg-perm',
    msg_id: 'turn-1',
    conversation_id: 'conversation-1',
    type: 'permission',
    position: 'left',
    content: { call_id: 'perm-1', title: 'Allow?' },
    created_at: 400,
  },
  {
    id: 'msg-answer',
    msg_id: 'turn-1',
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'left',
    content: { content: '最终回答' },
    created_at: 500,
  },
] as unknown as TMessage[];

const activity: TurnActivity = {
  conversation_id: 'conversation-1',
  turn_id: 'turn-1',
  assistant_msg_id: 'msg-answer',
  started_at_ms: 200,
  ended_at_ms: 900,
  status: 'done',
  revision: 2,
  header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 3 },
  blocks: [
    {
      id: 'think:1',
      seq: 1,
      kind: 'thinking',
      status: 'done',
      title_text: '思考内容',
      detail_ref: { message_id: 'msg-think' },
    },
    { id: 'call-1', seq: 2, kind: 'tool_call', status: 'done', raw_name: 'Bash', detail_ref: { call_id: 'call-1' } },
    { id: 'call-group', seq: 3, kind: 'tool_group', status: 'done', detail_ref: { call_id: 'call-group' } },
  ],
};

function Wrapper({ children, list = messages }: PropsWithChildren<{ list?: TMessage[] }>): JSX.Element {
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
  state.killSwitch = false;
  state.activities = { 'turn-1': activity };
  state.lastEnabled = undefined;
  state.listeners.clear();
  autoScroll.pinnedToBottom = false;
  autoScroll.scrollToBottom.mockClear();
});

const expectLegacyRowsShown = () => {
  expect(screen.getByTestId('thinking-msg-think')).toBeInTheDocument();
  expect(screen.getByTestId('tool-summary').textContent).toContain('msg-tool');
  expect(screen.getByTestId('tool-summary').textContent).toContain('msg-group');
  expect(screen.getByTestId('permission-msg-perm')).toBeInTheDocument();
  expect(screen.getByTestId('msgtext-msg-answer')).toBeInTheDocument();
};

describe('MessageList dual display mode (REQ-037)', () => {
  it('classic mode (default) renders legacy rows and no activity view', () => {
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper>{children}</Wrapper> });
    expectLegacyRowsShown();
    expect(screen.queryByTestId('turn-activity-item')).not.toBeInTheDocument();
    expect(state.lastEnabled).toBe(false);
  });

  it('activity mode renders the unified header/panel and hides covered legacy rows only', () => {
    state.mode = 'activity';
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper>{children}</Wrapper> });

    expect(screen.getByTestId('turn-activity-item')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('3 steps');
    // Covered legacy rows hidden to avoid duplicate UI.
    expect(screen.queryByTestId('thinking-msg-think')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tool-summary')).not.toBeInTheDocument();
    // Final answer and permission card stay visible.
    expect(screen.getByTestId('msgtext-msg-answer')).toBeInTheDocument();
    expect(screen.getByTestId('permission-msg-perm')).toBeInTheDocument();
    // Activity renders after the user message and before the final answer.
    const content = screen.getByTestId('message-list-content');
    const html = content.innerHTML;
    expect(html.indexOf('msgtext-user-1')).toBeLessThan(html.indexOf('turn-activity-item'));
    expect(html.indexOf('turn-activity-item')).toBeLessThan(html.indexOf('msgtext-msg-answer'));
    expect(state.lastEnabled).toBe(true);
  });

  it('switching the setting takes effect immediately in both directions', () => {
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper>{children}</Wrapper> });
    expect(screen.getByTestId('thinking-msg-think')).toBeInTheDocument();

    act(() => setDisplayMode('activity'));
    expect(screen.getByTestId('turn-activity-item')).toBeInTheDocument();
    expect(screen.queryByTestId('thinking-msg-think')).not.toBeInTheDocument();

    act(() => setDisplayMode('classic'));
    expect(screen.queryByTestId('turn-activity-item')).not.toBeInTheDocument();
    expectLegacyRowsShown();
  });

  it('falls back to legacy rendering in activity mode when no activity exists', () => {
    state.mode = 'activity';
    state.activities = {};
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper>{children}</Wrapper> });
    expect(screen.queryByTestId('turn-activity-item')).not.toBeInTheDocument();
    expectLegacyRowsShown();
  });

  it('kill switch forces classic rendering even when activity summary is selected', () => {
    state.mode = 'activity';
    state.killSwitch = true;
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper>{children}</Wrapper> });
    expect(screen.queryByTestId('turn-activity-item')).not.toBeInTheDocument();
    expectLegacyRowsShown();
    expect(state.lastEnabled).toBe(false);
  });

  it('expands the activity panel and scrolls the outer list to the bottom only when it is pinned', async () => {
    state.mode = 'activity';
    autoScroll.pinnedToBottom = true;
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper>{children}</Wrapper> });
    const toggle = screen.getByTestId('turn-activity-toggle');
    fireEvent.click(toggle);
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    await vi.waitFor(() => expect(autoScroll.scrollToBottom).toHaveBeenCalledWith('auto'));
    expect(autoScroll.scrollToBottom).toHaveBeenCalledTimes(1);

    // Collapse, then expand again while the outer list is no longer pinned:
    // the panel opens without asking the outer list to jump to the bottom.
    autoScroll.scrollToBottom.mockClear();
    autoScroll.pinnedToBottom = false;
    fireEvent.click(toggle);
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(autoScroll.scrollToBottom).not.toHaveBeenCalled();
  });
});

describe('B1 activity mode hides real-shape live rows', () => {
  it('hides a live thinking card whose id is a random uuid and msg_id is the segment id', () => {
    state.mode = 'activity';
    const liveMessages: TMessage[] = [
      {
        id: 'user-live',
        msg_id: 'user-msg',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'right',
        content: { content: '问题' },
        created_at: 100,
      },
      {
        id: '3f0a8c1e-uuid-live',
        msg_id: 'seg-think-1',
        conversation_id: 'conversation-1',
        type: 'thinking',
        position: 'left',
        content: { content: '实时思考', status: 'done' },
        created_at: 200,
      },
      {
        id: 'msg-live-answer',
        msg_id: 'turn-live',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'left',
        content: { content: '实时回答' },
        created_at: 300,
      },
    ] as unknown as TMessage[];
    state.activities = {
      'turn-live': {
        conversation_id: 'conversation-1',
        turn_id: 'turn-live',
        assistant_msg_id: 'msg-live-answer',
        started_at_ms: 150,
        status: 'done',
        revision: 2,
        header: { title_kind: 'WorkedFor', title_source: 'Completed', step_count: 0, elapsed_ms: 500 },
        blocks: [
          {
            id: 'think:seg-think-1',
            seq: 1,
            kind: 'thinking',
            status: 'done',
            detail_ref: { message_id: 'seg-think-1' },
          },
        ],
      },
    };

    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={liveMessages}>{children}</Wrapper> });
    expect(screen.queryByTestId('thinking-3f0a8c1e-uuid-live')).not.toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-item')).toBeInTheDocument();
    expect(screen.getByTestId('msgtext-msg-live-answer')).toBeInTheDocument();
  });

  it('hides a workflow tool_group roster persisted with {container}:{ref} ids', () => {
    state.mode = 'activity';
    const workflowMessages: TMessage[] = [
      {
        id: 'toolu_wf',
        msg_id: 'toolu_wf',
        conversation_id: 'conversation-1',
        type: 'tool_call',
        position: 'left',
        content: { call_id: 'toolu_wf', name: 'Workflow', status: 'completed' },
        created_at: 200,
      },
      {
        id: 'toolu_wf:agent-a',
        msg_id: 'toolu_wf:agent-a',
        conversation_id: 'conversation-1',
        type: 'tool_group',
        position: 'left',
        content: [
          { call_id: 'toolu_wf:agent-a', name: 'agent-a', status: 'completed' },
          { call_id: 'toolu_wf:agent-b', name: 'agent-b', status: 'completed' },
        ],
        created_at: 300,
      },
      {
        id: 'other_group:agent-x',
        msg_id: 'other_group:agent-x',
        conversation_id: 'conversation-1',
        type: 'tool_group',
        position: 'left',
        content: [{ call_id: 'other_group:agent-x', name: 'agent-x', status: 'completed' }],
        created_at: 350,
      },
      {
        id: 'msg-wf-answer',
        msg_id: 'turn-wf',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'left',
        content: { content: '工作流回答' },
        created_at: 400,
      },
    ] as unknown as TMessage[];
    state.activities = {
      'turn-wf': {
        conversation_id: 'conversation-1',
        turn_id: 'turn-wf',
        assistant_msg_id: 'msg-wf-answer',
        started_at_ms: 150,
        status: 'done',
        revision: 2,
        header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 2 },
        blocks: [
          {
            id: 'toolu_wf',
            seq: 1,
            kind: 'tool_group',
            group_kind: 'workflow',
            status: 'done',
            detail_ref: { call_id: 'toolu_wf', source: 'workflow' },
            children: [
              {
                id: 'subagent:toolu_wf:0',
                seq: 2,
                kind: 'subagent',
                parent_id: 'toolu_wf',
                status: 'done',
                detail_ref: { call_id: 'toolu_wf', source: 'workflow' },
              },
            ],
          },
        ],
      },
    };

    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={workflowMessages}>{children}</Wrapper> });
    expect(screen.getByTestId('turn-activity-item')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-title').textContent).toBe('2 steps');
    // Both the container tool_call and legacy workflow tool_group are hidden.
    expect(screen.queryByTestId('tool-summary')?.textContent ?? '').not.toContain('toolu_wf');
    expect(screen.queryByTestId('tool-summary')?.textContent ?? '').not.toContain('toolu_wf:agent-a');
    // Unrelated tool_group remains visible (no over-hiding).
    expect(screen.getByTestId('tool-summary').textContent).toContain('other_group:agent-x');
    expect(screen.getByTestId('msgtext-msg-wf-answer')).toBeInTheDocument();
  });
});

describe('BUG-159 same-sender timeline grouping', () => {
  it('keeps Lead task notice + prompt together around the member activity item and preserves expand state', () => {
    state.mode = 'activity';
    state.activities = {
      'turn-scroll': {
        conversation_id: 'conversation-1',
        turn_id: 'turn-scroll',
        assistant_msg_id: 'msg-covered',
        started_at_ms: 110,
        ended_at_ms: 190,
        status: 'done',
        revision: 1,
        header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 1 },
        blocks: [
          {
            id: 'think:scroll',
            seq: 1,
            kind: 'thinking',
            status: 'done',
            detail_ref: { message_id: 'msg-covered' },
          },
        ],
      },
    };
    const baseList = [
      {
        id: 'lead-notice',
        msg_id: 'lead-notice',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'left',
        content: {
          content: 'Task assigned to you (#p5-837)',
          teammateMessage: true,
          senderName: '项目Lead',
          senderConversationId: 'lead-conv',
        },
        created_at: 100,
      },
      {
        id: 'msg-covered',
        msg_id: 'msg-covered',
        conversation_id: 'conversation-1',
        type: 'thinking',
        position: 'left',
        content: { content: 'member thinking' },
        created_at: 130,
      },
      {
        id: 'lead-prompt',
        msg_id: 'lead-prompt',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'left',
        content: {
          content: 'P5-837 detailed instructions',
          teammateMessage: true,
          senderName: '项目Lead',
          senderConversationId: 'lead-conv',
        },
        created_at: 150,
      },
      {
        id: 'member-answer',
        msg_id: 'member-answer',
        conversation_id: 'conversation-1',
        type: 'text',
        position: 'left',
        content: { content: 'member final answer' },
        created_at: 200,
      },
    ] as unknown as TMessage[];
    const ListUpdater = ({ messages }: { messages: TMessage[] }) => {
      const updateMessageList = useUpdateMessageList();
      React.useEffect(() => {
        updateMessageList(messages);
      }, [messages, updateMessageList]);
      return null;
    };
    const renderTree = (providerList: TMessage[], liveList: TMessage[]) => (
      <Wrapper list={providerList}>
        <ListUpdater messages={liveList} />
        <MessageList />
      </Wrapper>
    );

    const { rerender } = render(renderTree(baseList, baseList));
    const assertGroupedOrder = () => {
      const html = screen.getByTestId('message-list-content').innerHTML;
      const notice = html.indexOf('msgtext-lead-notice');
      const prompt = html.indexOf('msgtext-lead-prompt');
      const activity = html.indexOf('turn-activity-item');
      const answer = html.indexOf('msgtext-member-answer');
      expect(notice).toBeGreaterThanOrEqual(0);
      expect(prompt).toBeGreaterThan(notice);
      expect(activity).toBeGreaterThan(prompt);
      expect(answer).toBeGreaterThan(activity);
    };
    assertGroupedOrder();
    expect(screen.queryByTestId('thinking-msg-covered')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-toggle').getAttribute('aria-expanded')).toBe('true');

    const extraMessage = {
      id: 'later-message',
      msg_id: 'later-message',
      conversation_id: 'conversation-1',
      type: 'text',
      position: 'left',
      content: { content: 'later message' },
      created_at: 250,
    } as unknown as TMessage;
    rerender(renderTree(baseList, [...baseList, extraMessage]));
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-toggle').getAttribute('aria-expanded')).toBe('true');
    assertGroupedOrder();
    expect(screen.getByTestId('message-list-content').innerHTML.indexOf('msgtext-later-message')).toBeGreaterThan(
      screen.getByTestId('message-list-content').innerHTML.indexOf('msgtext-member-answer')
    );
  });
});

const truncatedActivity = (truncated: boolean): TurnActivity => ({
  conversation_id: 'conversation-1',
  turn_id: 'turn-trunc',
  assistant_msg_id: 'msg-final',
  started_at_ms: 100,
  ended_at_ms: 900,
  status: 'done',
  revision: 1,
  truncated,
  header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 2 },
  blocks: [
    {
      id: 'think:1',
      seq: 1,
      kind: 'thinking',
      status: 'done',
      title_text: '已被覆盖的思考',
      detail_ref: { message_id: 'msg-think' },
    },
    {
      id: 'call-1',
      seq: 2,
      kind: 'tool_call',
      status: 'done',
      raw_name: 'Bash',
      detail_ref: { call_id: 'call-1' },
    },
  ],
});

describe('BUG-163 truncated activity tail presentation', () => {
  const truncatedMessages = [
    {
      id: 'user-1',
      msg_id: 'user-msg',
      conversation_id: 'conversation-1',
      type: 'text',
      position: 'right',
      content: { content: '长回合问题' },
      created_at: 50,
    },
    {
      id: 'msg-think',
      msg_id: 'turn-trunc',
      backend_turn_id: 'turn-trunc',
      conversation_id: 'conversation-1',
      type: 'thinking',
      position: 'left',
      content: { content: '已被覆盖的思考' },
      created_at: 100,
    },
    {
      id: 'msg-tool',
      msg_id: 'turn-trunc',
      backend_turn_id: 'turn-trunc',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      position: 'left',
      content: { call_id: 'call-1', name: 'Bash', status: 'completed' },
      created_at: 150,
    },
    {
      id: 'msg-tail-think',
      msg_id: 'turn-trunc',
      backend_turn_id: 'turn-trunc',
      conversation_id: 'conversation-1',
      type: 'thinking',
      position: 'left',
      content: { content: '截断后的思考一', duration_ms: 41000 },
      created_at: 200,
    },
    {
      id: 'msg-tail-tool',
      msg_id: 'turn-trunc',
      backend_turn_id: 'turn-trunc',
      conversation_id: 'conversation-1',
      type: 'tool_call',
      position: 'left',
      content: { call_id: 'call-tail', name: 'Bash', status: 'completed' },
      created_at: 300,
    },
    {
      id: 'msg-final',
      msg_id: 'turn-trunc',
      backend_turn_id: 'turn-trunc',
      conversation_id: 'conversation-1',
      type: 'text',
      position: 'left',
      content: { content: '最终回答' },
      created_at: 400,
    },
  ] as unknown as TMessage[];

  it('groups uncovered tail rows under a truncation notice and shows a collapsed header chip', () => {
    state.mode = 'activity';
    state.activities = { 'turn-trunc': truncatedActivity(true) };
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={truncatedMessages}>{children}</Wrapper> });

    // Collapsed header shows the truncation hint without expanding.
    expect(screen.queryByTestId('turn-activity-panel')).not.toBeInTheDocument();
    const chip = screen.getByTestId('turn-activity-truncated-chip');
    expect(chip.textContent).toBe('Details truncated');

    const tail = screen.getByTestId('turn-activity-tail');
    expect(tail.getAttribute('data-turn-id')).toBe('turn-trunc');
    expect(tail.getAttribute('data-tail-count')).toBe('2');
    expect(within(tail).getByTestId('turn-activity-tail-note').textContent).toContain('2 later steps');
    // Tail rows stay visible and readable.
    expect(within(tail).getByTestId('thinking-msg-tail-think')).toBeInTheDocument();
    const summary = within(tail).getByTestId('tool-summary');
    expect(summary.textContent).toContain('msg-tail-tool');
    expect(summary.textContent).not.toContain('msg-tool');
    // Covered rows are hidden and not duplicated; final answer stays outside the tail.
    expect(screen.queryByTestId('thinking-msg-think')).not.toBeInTheDocument();
    expect(within(tail).queryByTestId('msgtext-msg-final')).not.toBeInTheDocument();
    expect(screen.getByTestId('msgtext-msg-final')).toBeInTheDocument();

    // Expanded panel keeps its existing footer truncation note.
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(screen.getByTestId('turn-activity-panel')).toBeInTheDocument();
    expect(screen.getByTestId('turn-activity-truncated').textContent).toBe('Details truncated');
    expect(screen.getByTestId('turn-activity-truncated-chip').querySelector('svg')).toBeTruthy();
  });

  it('does not render a truncation hint or tail group for non-truncated activity', () => {
    state.mode = 'activity';
    state.activities = { 'turn-trunc': truncatedActivity(false) };
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={truncatedMessages}>{children}</Wrapper> });

    expect(screen.queryByTestId('turn-activity-truncated-chip')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-tail')).not.toBeInTheDocument();
    expect(screen.queryByTestId('turn-activity-tail-note')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    expect(screen.queryByTestId('turn-activity-truncated')).not.toBeInTheDocument();
  });
});

describe('MessageList elicitation frames (REQ-052 phase B)', () => {
  const elicitationMessage = {
    id: 'msg-elicit',
    msg_id: 'turn-1',
    conversation_id: 'conversation-1',
    type: 'elicitation',
    position: 'left',
    content: {
      session_id: 'conversation-1',
      request_id: 'elicit-1',
      server: 'aionui-cua',
      message: 'Allow CUA to control Notepad?',
      requested_schema: { type: 'object', properties: { allow: { type: 'boolean' } } },
    },
    created_at: 450,
  } as unknown as TMessage;

  it('renders the elicitation card in classic mode alongside legacy rows', () => {
    const list = [...messages, elicitationMessage];
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={list}>{children}</Wrapper> });
    expect(screen.getByTestId('elicitation-msg-elicit')).toBeInTheDocument();
    expect(screen.getByTestId('elicitation-msg-elicit')).toHaveAttribute('data-type', 'elicitation');
  });

  it('keeps the elicitation card visible in activity-summary mode (never covered as a legacy row)', () => {
    state.mode = 'activity';
    const list = [...messages, elicitationMessage];
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={list}>{children}</Wrapper> });
    expect(screen.getByTestId('turn-activity-item')).toBeInTheDocument();
    expect(screen.getByTestId('elicitation-msg-elicit')).toBeInTheDocument();
    const content = screen.getByTestId('message-list-content');
    expect(content.querySelector('[data-testid="elicitation-msg-elicit"]')).not.toBeNull();
    cleanup();

    // Same message also survives in a truncated-activity tail scenario (not swallowed).
    state.activities = { 'turn-1': { ...activity, truncated: true } };
    render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={list}>{children}</Wrapper> });
    const tail = screen.queryByTestId('turn-activity-tail');
    if (tail) {
      expect(within(tail).queryByTestId('elicitation-msg-elicit')).not.toBeInTheDocument();
    }
    expect(screen.getByTestId('elicitation-msg-elicit')).toBeInTheDocument();
  });
});
