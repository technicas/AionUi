/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { type PropsWithChildren } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageText, TMessage } from '@/common/chat/chatLib';
import {
  MessageListLoadingProvider,
  MessageListProvider,
  MessagePaginationProvider,
} from '@/renderer/pages/conversation/Messages/hooks';
import MessageList from '@/renderer/pages/conversation/Messages/MessageList';

const state = vi.hoisted(() => ({
  isProcessing: false,
  displayMode: 'classic' as 'classic' | 'activity',
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string; count?: number }) => options?.defaultValue ?? _key,
  }),
}));

vi.mock('react-router-dom', () => ({
  useLocation: () => ({ key: 'location-key', state: {} }),
  useNavigate: () => vi.fn(),
}));

vi.mock('@arco-design/web-react', () => ({
  Image: {
    PreviewGroup: ({ children }: PropsWithChildren) => <>{children}</>,
  },
  Alert: () => null,
  Message: { error: vi.fn() },
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      getFileMetadata: { invoke: vi.fn() },
      getImageBase64: { invoke: vi.fn() },
      readFile: { invoke: vi.fn() },
      getContentMetadata: { invoke: vi.fn() },
      readContent: { invoke: vi.fn() },
    },
    conversation: {
      fork: { invoke: vi.fn() },
      ensureRuntime: { invoke: vi.fn().mockResolvedValue(undefined) },
    },
  },
}));

vi.mock('@/renderer/hooks/context/ConversationContext', () => ({
  useConversationContextSafe: () => ({
    conversation_id: 'conversation-1',
    type: 'aionrs',
    workspace: '/workspace/demo',
  }),
}));

vi.mock('@/renderer/hooks/chat/useSessionDisplayMode', () => ({
  useSessionDisplayMode: () => [state.displayMode, vi.fn()],
  resolveSessionDisplayMode: (mode: string | undefined) => mode ?? 'classic',
}));

vi.mock('@/renderer/pages/conversation/Messages/hooks/useTurnActivities', () => ({
  useTurnActivities: () => ({ activities: {}, loadMore: vi.fn() }),
}));

vi.mock('@/renderer/pages/conversation/runtime/useConversationRuntimeView', () => ({
  useConversationRuntimeView: () => ({ isProcessing: state.isProcessing }),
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

vi.mock('@/renderer/pages/conversation/Preview/context/PreviewContext', () => ({
  usePreviewContext: () => ({ openPreview: vi.fn() }),
}));

vi.mock('@/renderer/components/chat/CollapsibleContent', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/renderer/components/media/FilePreview', () => ({
  __esModule: true,
  default: ({ path }: { path: string }) => <div data-testid='file-preview'>{path}</div>,
}));

vi.mock('@/renderer/components/media/HorizontalFileList', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/renderer/components/Markdown', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <div data-testid='markdown-body'>{children}</div>,
}));

vi.mock('@/renderer/utils/chat/skillSuggestParser', () => ({
  hasSkillSuggest: () => false,
  stripSkillSuggest: (content: string) => content,
}));

vi.mock('@/renderer/utils/chat/thinkTagFilter', () => ({
  hasThinkTags: () => false,
  stripThinkTags: (content: string) => content,
}));

vi.mock('@/renderer/utils/model/agentLogo', () => ({
  useAgentLogos: () => ({}),
  resolveAgentLogo: () => null,
}));

vi.mock('@/renderer/pages/conversation/Messages/components/TeammateMessageAvatar', () => ({
  __esModule: true,
  default: ({ senderName }: { senderName?: string }) => <span data-testid='teammate-avatar'>{senderName}</span>,
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/renderer/pages/conversation/Messages/components/MessageTips', () => ({
  default: () => <div>tips</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageToolCall', () => ({
  default: () => <div>tool_call</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageToolGroup', () => ({
  default: () => <div>tool_group</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageAgentStatus', () => ({
  default: () => <div>agent_status</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessagePermission', () => ({
  default: () => <div>permission</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/acp/MessageAcpPermission', () => ({
  default: () => <div>acp_permission</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/acp/MessageAcpToolCall', () => ({
  default: () => <div>acp_tool_call</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/acp/MessageAcpTerminalOutput', () => ({
  default: () => <div>acp_terminal</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/MessageQuestion', () => ({
  default: () => <div>question</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageThinking', () => ({
  default: () => <div>thinking</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageCronTrigger', () => ({
  default: () => <div>cron_trigger</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageSkillSuggest', () => ({
  default: () => <div>skill_suggest</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/components/MessageToolGroupSummary', () => ({
  default: () => <div>tool_summary</div>,
}));
vi.mock('@/renderer/pages/conversation/Messages/MessageFileChanges', () => ({
  __esModule: true,
  default: () => <div>file_changes</div>,
  parseDiff: vi.fn(),
}));
vi.mock('@/renderer/pages/conversation/Messages/components/SelectionReplyButton', () => ({
  default: () => null,
}));
vi.mock('@/renderer/pages/conversation/Messages/anchorRail', () => ({
  MessageAnchorRail: () => null,
}));

vi.mock('@icon-park/react', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    Copy: () => <span data-testid='copy-icon' />,
    Right: ({ size }: { size?: number }) => <span data-testid='right-icon' data-size={String(size)} />,
    Down: () => <span>down</span>,
  };
});

const LONG_A = '## 进度回报\n\n' + '这是第一条足够长的 AI 间回复正文，用于验证多行折叠条与批量展开。'.repeat(3);
const LONG_B =
  '## 补充说明\n\n这是第二条足够长的 AI 间回复正文，' +
  '带有完整说明和后续动作，并且包含多行内容用于折叠验证。'.repeat(3);

let clock = 100;
const teammate = (id: string, content: string, contentOverrides: Partial<IMessageText['content']> = {}): TMessage =>
  ({
    id,
    msg_id: id,
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'left',
    status: 'finish',
    created_at: ++clock,
    content: {
      content,
      teammateMessage: true,
      senderName: '项目Lead',
      senderConversationId: 'lead-conv',
      ...contentOverrides,
    },
  }) as unknown as TMessage;

const localText = (id: string, content: string): TMessage =>
  ({
    id,
    msg_id: id,
    conversation_id: 'conversation-1',
    type: 'text',
    position: 'left',
    status: 'finish',
    created_at: ++clock,
    content: { content },
  }) as unknown as TMessage;

function Wrapper({ children, messages }: PropsWithChildren<{ messages: TMessage[] }>): JSX.Element {
  return (
    <MessageListLoadingProvider value={false}>
      <MessagePaginationProvider
        value={{ hasMoreBefore: false, hasMoreAfter: false, isLoadingBefore: false, isLoadingAnchor: false }}
      >
        <MessageListProvider value={messages}>{children}</MessageListProvider>
      </MessagePaginationProvider>
    </MessageListLoadingProvider>
  );
}

const renderList = (messages: TMessage[]) =>
  render(<MessageList />, {
    wrapper: ({ children }) => <Wrapper messages={messages}>{children}</Wrapper>,
  });

beforeEach(() => {
  state.isProcessing = false;
  state.displayMode = 'classic';
  clock = 100;
});

describe('MessageList teammate fold bulk toolbar (REQ-039)', () => {
  it('shows Show all / Collapse before the first foldable teammate row when >=2 foldable rows exist', () => {
    renderList([
      teammate('short-1', '收到。'),
      teammate('long-1', LONG_A),
      teammate('long-2', LONG_B),
      teammate('system-1', LONG_A, { senderName: 'team_system' }),
      localText('local-1', LONG_A),
    ]);

    const toolbar = screen.getByTestId('teammate-fold-toolbar');
    const button = screen.getByTestId('teammate-fold-all');
    expect(toolbar).toBeInTheDocument();
    expect(button).toHaveTextContent('Show all');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe('teammate-fold-body-long-1 teammate-fold-body-long-2');

    const toggles = screen.getAllByTestId('teammate-fold-toggle');
    expect(toggles).toHaveLength(2);
    expect(toggles.every((toggle) => toggle.getAttribute('aria-expanded') === 'false')).toBe(true);

    // Toolbar precedes the first foldable row and is not inside any row.
    const firstToggle = toggles[0];
    expect(toolbar.compareDocumentPosition(firstToggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(firstToggle.closest('[data-testid="message-text-"]')).toBeNull();
    expect(screen.queryByTestId('msgtext-short-1')).toBeNull();
    expect(document.querySelectorAll('[data-testid="teammate-fold-all"]')).toHaveLength(1);
  });

  it('expands and collapses only foldable teammate rows, keeping button focus', () => {
    renderList([teammate('long-1', LONG_A), teammate('long-2', LONG_B), teammate('short-1', '收到。')]);
    const button = screen.getByTestId('teammate-fold-all');
    const toggles = screen.getAllByTestId('teammate-fold-toggle');

    button.focus();
    fireEvent.click(button);
    expect(toggles.every((toggle) => toggle.getAttribute('aria-expanded') === 'true')).toBe(true);
    expect(screen.getAllByTestId('teammate-fold-body').every((body) => !(body as HTMLElement).hidden)).toBe(true);
    expect(button).toHaveTextContent('Collapse');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(button);
    expect(screen.getAllByTestId('teammate-fold-toggle')).toHaveLength(2);

    fireEvent.click(button);
    expect(toggles.every((toggle) => toggle.getAttribute('aria-expanded') === 'false')).toBe(true);
    expect(button).toHaveTextContent('Show all');
    expect(document.activeElement).toBe(button);
  });

  it('recomputes the mixed state after a single row toggles', () => {
    renderList([teammate('long-1', LONG_A), teammate('long-2', LONG_B)]);
    const button = screen.getByTestId('teammate-fold-all');
    const toggles = screen.getAllByTestId('teammate-fold-toggle');

    fireEvent.click(toggles[0]);
    expect(toggles[0].getAttribute('aria-expanded')).toBe('true');
    expect(toggles[1].getAttribute('aria-expanded')).toBe('false');
    expect(button).toHaveTextContent('Show all');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(button);
    expect(toggles.every((toggle) => toggle.getAttribute('aria-expanded') === 'true')).toBe(true);
    expect(button).toHaveTextContent('Collapse');

    fireEvent.click(toggles[1]);
    expect(button).toHaveTextContent('Show all');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('hides the toolbar for a single foldable teammate row but still toggles that row', () => {
    renderList([teammate('long-1', LONG_A), localText('local-1', LONG_B)]);
    expect(screen.queryByTestId('teammate-fold-toolbar')).not.toBeInTheDocument();
    const toggle = screen.getByTestId('teammate-fold-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('applies the same fold in activity display mode', () => {
    state.displayMode = 'activity';
    renderList([teammate('long-1', LONG_A), teammate('long-2', LONG_B)]);
    expect(screen.getByTestId('teammate-fold-toolbar')).toBeInTheDocument();
    expect(screen.getAllByTestId('teammate-fold-toggle')).toHaveLength(2);
    expect(screen.getAllByTestId('teammate-fold-toggle')[0].getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps teammate rows folded and local streaming text unfolded while processing', () => {
    state.isProcessing = true;
    renderList([teammate('long-1', LONG_A), localText('local-stream', LONG_B)]);
    const toggle = screen.getByTestId('teammate-fold-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getAllByTestId('teammate-fold-toggle')).toHaveLength(1);
    expect(screen.getByText(/这是第二条足够长的 AI 间回复正文/)).toBeInTheDocument();
  });
});
