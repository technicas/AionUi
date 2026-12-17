/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageText } from '@/common/chat/chatLib';
import { ConversationProvider } from '@/renderer/hooks/context/ConversationContext';
import MessageText from '@/renderer/pages/conversation/Messages/components/MessageText';
import { TeamIdentityProvider } from '@/renderer/pages/team/identity/TeamIdentityContext';
import { copyText } from '@/renderer/utils/ui/clipboard';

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

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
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

vi.mock('@arco-design/web-react', () => ({
  Alert: () => null,
  Message: { error: vi.fn() },
  Tooltip: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@icon-park/react', () => ({
  Copy: () => <span data-testid='copy-icon' />,
  Right: ({ size }: { size?: number }) => <span data-testid='right-icon' data-size={String(size)} />,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

const LONG_TEXT =
  '## 任务回报\n\n' + '这是一段足够长的 AI 间回复正文，用于验证默认折叠为单行并可展开查看全文。'.repeat(3);

const makeMessage = (
  content: string,
  overrides: Partial<IMessageText> = {},
  contentOverrides: Partial<IMessageText['content']> = {}
): IMessageText => ({
  id: 'msg-team-1',
  msg_id: 'msg-team-1',
  conversation_id: 'conv-1',
  type: 'text',
  position: 'left',
  status: 'finish',
  created_at: Date.now(),
  ...overrides,
  content: {
    content,
    teammateMessage: true,
    senderName: 'Agent A',
    senderConversationId: 'agent-a',
    ...contentOverrides,
  },
});

const renderMessage = (message: IMessageText, props: Record<string, unknown> = {}) =>
  render(
    <ConversationProvider value={{ conversationId: 'conv-1', workspace: '/workspace/demo', type: 'aionrs' }}>
      <MessageText message={message} {...props} />
    </ConversationProvider>
  );

beforeEach(() => {
  vi.mocked(copyText).mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Teammate fold bar (REQ-039)', () => {
  it('renders a complete long teammate reply as a collapsed single-line bar with excerpt', () => {
    renderMessage(makeMessage(LONG_TEXT));

    const toggle = screen.getByTestId('teammate-fold-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const body = screen.getByTestId('teammate-fold-body');
    expect(toggle.getAttribute('aria-controls')).toBe(body.id);
    expect(body.id).toBe('teammate-fold-body-msg-team-1');
    expect((body as HTMLElement).hidden).toBe(true);
    expect(body.getAttribute('role')).toBe('region');
    expect(toggle.textContent).toContain('Agent A');
    expect(toggle.textContent).toContain('任务回报');
    expect(screen.getAllByTestId('teammate-avatar')).toHaveLength(1);
    expect(screen.getByTestId('message-text-content')).toHaveTextContent('这是一段足够长的 AI 间回复正文');
  });

  it('toggles expansion by click and keyboard, keeping focus on the toggle', () => {
    renderMessage(makeMessage(LONG_TEXT));
    const toggle = screen.getByTestId('teammate-fold-toggle');
    const body = screen.getByTestId('teammate-fold-body') as HTMLElement;

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(body.hidden).toBe(false);
    expect(toggle.parentElement?.getAttribute('data-expanded')).toBe('true');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(body.hidden).toBe(true);

    toggle.focus();
    fireEvent.keyDown(toggle, { key: 'Enter' });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(toggle);

    fireEvent.keyDown(toggle, { key: ' ' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('does not toggle while a text selection is active', () => {
    const selectionSpy = vi.spyOn(window, 'getSelection');
    renderMessage(makeMessage(LONG_TEXT));
    const toggle = screen.getByTestId('teammate-fold-toggle');

    selectionSpy.mockReturnValue({
      isCollapsed: false,
      toString: () => 'Agent A',
    } as unknown as Selection);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    selectionSpy.mockReturnValue({ isCollapsed: true, toString: () => '' } as unknown as Selection);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('copies the full body while collapsed (not the excerpt)', async () => {
    renderMessage(makeMessage(LONG_TEXT));
    const toggle = screen.getByTestId('teammate-fold-toggle');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(screen.getByTestId('copy-icon').parentElement as HTMLElement);
    await waitFor(() => {
      expect(copyText).toHaveBeenCalledWith(LONG_TEXT);
    });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('supports controlled expansion from the message list', () => {
    const onFoldToggle = vi.fn();
    const message = makeMessage(LONG_TEXT);
    const { rerender } = render(
      <ConversationProvider value={{ conversationId: 'conv-1', workspace: '/workspace/demo', type: 'aionrs' }}>
        <MessageText message={message} foldOpen={false} onFoldToggle={onFoldToggle} />
      </ConversationProvider>
    );
    const toggle = screen.getByTestId('teammate-fold-toggle');
    fireEvent.click(toggle);
    expect(onFoldToggle).toHaveBeenCalledWith('msg-team-1');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    rerender(
      <ConversationProvider value={{ conversationId: 'conv-1', workspace: '/workspace/demo', type: 'aionrs' }}>
        <MessageText message={message} foldOpen={true} onFoldToggle={onFoldToggle} />
      </ConversationProvider>
    );
    expect(screen.getByTestId('teammate-fold-toggle').getAttribute('aria-expanded')).toBe('true');
    expect((screen.getByTestId('teammate-fold-body') as HTMLElement).hidden).toBe(false);
  });

  it('keeps the legacy bubble for short single-line teammate replies', () => {
    renderMessage(makeMessage('收到，马上处理。'));
    expect(screen.queryByTestId('teammate-fold-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('teammate-fold-body')).not.toBeInTheDocument();
    expect(screen.getByTestId('message-text-content')).toHaveTextContent('收到，马上处理。');
    expect(screen.getByTestId('teammate-avatar')).toBeInTheDocument();
  });

  it('keeps the legacy rendering for team_system, pending, JSON, attachment and local AI text', () => {
    const cases: Array<{ name: string; message: IMessageText }> = [
      { name: 'team_system', message: makeMessage(LONG_TEXT, {}, { senderName: 'team_system' }) },
      { name: 'pending', message: makeMessage(LONG_TEXT, { status: 'pending' }) },
      { name: 'work', message: makeMessage(LONG_TEXT, { status: 'work' }) },
      { name: 'json', message: makeMessage(JSON.stringify({ text: 'x'.repeat(200) })) },
      {
        name: 'attachment',
        message: makeMessage(LONG_TEXT + '\n\n[[AION_FILES]]\n/workspace/demo/uploads/shot.png'),
      },
      {
        name: 'local AI text',
        message: makeMessage(LONG_TEXT, {}, { teammateMessage: false }),
      },
    ];
    for (const item of cases) {
      const { unmount } = renderMessage(item.message);
      expect(screen.queryByTestId('teammate-fold-toggle'), item.name).not.toBeInTheDocument();
      expect(screen.getByTestId('message-text-content'), item.name).toBeInTheDocument();
      unmount();
    }
  });

  it('uses the mixed sender name color on the legacy bubble too', () => {
    render(
      <ConversationProvider value={{ conversationId: 'conv-1', workspace: '/workspace/demo', type: 'aionrs' }}>
        <TeamIdentityProvider colorOfConversation={() => '#5c9ea4'}>
          <MessageText message={makeMessage('收到。')} />
        </TeamIdentityProvider>
      </ConversationProvider>
    );
    const nameEl = screen.getAllByText('Agent A').find((el) => el.getAttribute('style'));
    expect(nameEl?.getAttribute('style')).toContain('--tf-identity');
  });
});
