/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type PropsWithChildren } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageText, TMessage } from '@/common/chat/chatLib';
import type { TurnActivity } from '@/common/chat/turnActivity';
import {
  MessageListLoadingProvider,
  MessageListProvider,
  MessagePaginationProvider,
} from '@/renderer/pages/conversation/Messages/hooks';

const state = vi.hoisted(() => ({
  mode: 'classic' as 'classic' | 'activity',
  activities: {} as Record<string, TurnActivity>,
  isProcessing: false,
  activeTurnId: null as string | null,
  listeners: new Set<() => void>(),
}));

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
      return [mode, () => {}];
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

const DICT: Record<string, string> = {
  'conversation.todo.title': 'Task list',
  'conversation.todo.expand': 'Expand task list',
  'conversation.todo.collapse': 'Collapse task list',
  'conversation.todo.copy': 'Copy list',
  'conversation.todo.now': 'Now: {{content}}',
  'conversation.todo.progressLabel': '{{completed}} of {{total}} done',
  'conversation.planBar.progress': '{{completed}}/{{total}}',
  'conversation.turnActivity.failedCount': '{{count}} failed',
  'conversation.turnActivity.copied': 'Copied',
  'conversation.turnActivity.steps': '{{count}} steps',
  'conversation.todo.status.pending': 'Pending',
  'conversation.todo.status.inProgress': 'In progress',
  'conversation.todo.status.completed': 'Completed',
  'conversation.todo.status.failed': 'Failed',
  'conversation.todo.status.cancelled': 'Cancelled',
  'conversation.todo.status.skipped': 'Skipped',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      let value = DICT[key] ?? key;
      if (params) {
        for (const [name, raw] of Object.entries(params)) {
          if (name === 'defaultValue') continue;
          value = value.replaceAll(`{{${name}}}`, String(raw));
        }
      }
      return value;
    },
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
  useConversationRuntimeView: () => ({
    isProcessing: state.isProcessing,
    activeTurnId: state.activeTurnId,
    hydrated: true,
  }),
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

import MessageList from '@/renderer/pages/conversation/Messages/MessageList';
import { resetTodoStoresForTest } from '@/renderer/pages/conversation/Messages/components/TurnTodo/todoStores';

const userMessage = (created_at = 100): TMessage =>
  ({
    id: 'user-1',
    msg_id: 'user-msg',
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'right',
    content: { content: 'question' },
    created_at,
  }) as unknown as TMessage;

const assistantMessage = (id: string, created_at: number, backend_turn_id?: string, msg_id?: string): TMessage =>
  ({
    id,
    msg_id: msg_id ?? id,
    backend_turn_id,
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'left',
    content: { content: `answer ${id}` },
    created_at,
  }) as unknown as TMessage;

const planMessage = (
  id: string,
  entries: Array<{ content: string; status: string }>,
  opts: { created_at?: number; turn_id?: string } = {}
): TMessage =>
  ({
    id,
    msg_id: id,
    conversation_id: 'conversation-1',
    type: 'plan',
    position: 'left',
    created_at: opts.created_at ?? 120,
    content: { session_id: 'conversation-1', entries, ...(opts.turn_id ? { turn_id: opts.turn_id } : {}) },
  }) as unknown as TMessage;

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

const renderList = (list: TMessage[]) =>
  render(<MessageList />, { wrapper: ({ children }) => <Wrapper list={list}>{children}</Wrapper> });

beforeEach(() => {
  state.mode = 'classic';
  state.activities = {};
  state.isProcessing = false;
  state.activeTurnId = null;
  state.listeners.clear();
  resetTodoStoresForTest();
});

afterEach(() => {
  cleanup();
  resetTodoStoresForTest();
});

describe('MessageList REQ-043 turn_todo injection', () => {
  it('renders the todo card before the first message of its turn and never renders the plan row', () => {
    const list = [
      userMessage(100),
      assistantMessage('msg-first', 110, 'turn-1'),
      planMessage(
        'plan:turn-1',
        [
          { content: 'read code', status: 'completed' },
          { content: 'write tests', status: 'pending' },
        ],
        { created_at: 120, turn_id: 'turn-1' }
      ),
    ];
    const { container } = renderList(list);
    expect(screen.queryAllByTestId('turn-todo')).toHaveLength(1);
    expect(container.querySelectorAll('[data-message-type="plan"]')).toHaveLength(0);
    expect(screen.getByTestId('turn-todo-progress').textContent).toBe('1/2');
    const todoWrapper = container.querySelector('[data-testid="turn-todo-item"][data-turn-id="turn-1"]');
    expect(todoWrapper).not.toBeNull();
    const html = container.querySelector('[data-testid="message-list-content"]')?.innerHTML ?? '';
    expect(html.indexOf('msgtext-user-1')).toBeLessThan(html.indexOf('data-testid="turn-todo-item"'));
    expect(html.indexOf('data-testid="turn-todo-item"')).toBeLessThan(html.indexOf('msgtext-msg-first'));
  });

  it('keeps only the latest plan snapshot for the same turn', () => {
    const list = [
      userMessage(100),
      assistantMessage('msg-first', 110, 'turn-1'),
      planMessage('plan:a', [{ content: 'old step', status: 'pending' }], { created_at: 120, turn_id: 'turn-1' }),
      planMessage(
        'plan:b',
        [
          { content: 'new step done', status: 'completed' },
          { content: 'new step open', status: 'in_progress' },
        ],
        { created_at: 130, turn_id: 'turn-1' }
      ),
    ];
    renderList(list);
    expect(screen.queryAllByTestId('turn-todo')).toHaveLength(1);
    expect(screen.getByText('new step done')).toBeTruthy();
    expect(screen.queryByText('old step')).toBeNull();
    expect(screen.getByTestId('turn-todo-progress').textContent).toBe('1/2');
  });

  it('omits the card entirely when entries are empty', () => {
    const list = [
      userMessage(100),
      assistantMessage('msg-first', 110, 'turn-1'),
      planMessage('plan:empty', [], { turn_id: 'turn-1' }),
    ];
    const { container } = renderList(list);
    expect(screen.queryByTestId('turn-todo')).toBeNull();
    expect(container.querySelectorAll('[data-message-type="plan"]')).toHaveLength(0);
  });

  it('anchors legacy plans without turn_id at the plan row position', () => {
    const list = [
      userMessage(100),
      assistantMessage('msg-a', 200),
      planMessage('plan:legacy', [{ content: 'legacy step', status: 'pending' }], { created_at: 250 }),
    ];
    const { container } = renderList(list);
    expect(screen.getByTestId('turn-todo')).toBeTruthy();
    const html = container.querySelector('[data-testid="message-list-content"]')?.innerHTML ?? '';
    expect(html.indexOf('msgtext-msg-a')).toBeLessThan(html.indexOf('data-testid="turn-todo-item"'));
  });

  it('marks the card running only when the plan turn matches the active turn', () => {
    const entries = [
      { content: 'active step', status: 'in_progress' },
      { content: 'open step', status: 'pending' },
    ];
    const list = [
      userMessage(100),
      assistantMessage('msg-first', 110, 'turn-1'),
      planMessage('plan:turn-1', entries, { turn_id: 'turn-1' }),
    ];

    state.isProcessing = true;
    state.activeTurnId = 'turn-1';
    const first = renderList(list);
    expect(screen.getByTestId('turn-todo').getAttribute('data-tone')).toBe('running');
    expect(screen.getByTestId('turn-todo-now').textContent).toBe('Now: active step');
    first.unmount();

    state.isProcessing = true;
    state.activeTurnId = 'turn-other';
    renderList(list);
    expect(screen.getByTestId('turn-todo').getAttribute('data-tone')).toBe('neutral');
    expect(screen.queryByTestId('turn-todo-now')).toBeNull();
  });

  it('places turn_todo above turn_activity and hides task_plan rows inside the activity panel', () => {
    state.mode = 'activity';
    state.activities = {
      'turn-1': {
        conversation_id: 'conversation-1',
        turn_id: 'turn-1',
        started_at_ms: 115,
        status: 'done',
        revision: 2,
        header: { title_kind: 'CompletedSteps', title_source: 'Completed', step_count: 1 },
        blocks: [
          { id: 'plan:turn-1', seq: 1, kind: 'task_plan', detail_ref: { message_id: 'plan:turn-1' } },
          { id: 'think:1', seq: 2, kind: 'thinking', status: 'done', title_text: 'think' },
          { id: 'call:1', seq: 3, kind: 'tool_call', status: 'done', raw_name: 'Bash' },
        ],
      },
    };
    const list = [
      userMessage(100),
      assistantMessage('msg-first', 110, 'turn-1'),
      planMessage(
        'plan:turn-1',
        [
          { content: 'step one', status: 'completed' },
          { content: 'step two', status: 'pending' },
        ],
        { created_at: 120, turn_id: 'turn-1' }
      ),
    ];
    const { container } = renderList(list);
    const html = container.querySelector('[data-testid="message-list-content"]')?.innerHTML ?? '';
    expect(html.indexOf('data-testid="turn-todo-item"')).toBeLessThan(html.indexOf('data-testid="turn-activity-item"'));
    expect(screen.getByTestId('turn-todo')).toBeTruthy();

    fireEvent.click(screen.getByTestId('turn-activity-toggle'));
    const rows = screen.getAllByTestId('turn-activity-row');
    expect(rows.map((row) => row.getAttribute('data-block-kind'))).toEqual(['thinking', 'tool_call']);
  });
});
