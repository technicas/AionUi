/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TChatConversation } from '@/common/config/storage';

const { configMock, layoutState } = vi.hoisted(() => {
  const values: Record<string, unknown> = {};
  return {
    configMock: {
      values,
      get: vi.fn((key: string) => values[key]),
      set: vi.fn((key: string, value: unknown) => {
        values[key] = value;
        return Promise.resolve();
      }),
      setLocal: vi.fn((key: string, value: unknown) => {
        values[key] = value;
      }),
      subscribe: vi.fn(() => () => {}),
    },
    layoutState: { isMobile: false },
  };
});

vi.mock('@/common/config/configService', () => ({
  configService: configMock,
}));

vi.mock('@/renderer/pages/conversation/Messages/MessageList', () => ({
  default: ({ className }: { className?: string }) => <div className={className}>message history</div>,
}));

vi.mock('@/renderer/pages/conversation/Messages/hooks', () => ({
  MessageListLoadingProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  MessageListProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  MessagePaginationProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useMessageLstCache: vi.fn(),
}));

vi.mock('@/renderer/pages/conversation/Messages/artifacts', () => ({
  ConversationArtifactProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/renderer/pages/conversation/components/ChatLayout', () => ({
  default: ({ children, headerExtra }: { children: React.ReactNode; headerExtra?: React.ReactNode }) => (
    <div>
      {headerExtra}
      {children}
    </div>
  ),
}));

vi.mock('@/renderer/pages/conversation/platforms/acp/AcpChat', () => ({
  __esModule: true,
  default: () => <div data-testid='mock-acp-chat'>acp chat</div>,
}));

vi.mock('@/renderer/pages/conversation/platforms/aionrs/AionrsChat', () => ({
  __esModule: true,
  default: () => <div data-testid='mock-aionrs-chat'>aionrs chat</div>,
}));

vi.mock('@/renderer/pages/conversation/platforms/aionrs/AionrsModelSelector', () => ({
  __esModule: true,
  default: () => <div data-testid='mock-aionrs-model-selector' />,
}));

vi.mock('@/renderer/pages/conversation/platforms/aionrs/useAionrsModelSelection', () => ({
  useAionrsModelSelection: () => ({ selection: undefined, setSelection: vi.fn() }),
}));

vi.mock('@/renderer/components/agent/AcpModelSelector', () => ({
  __esModule: true,
  default: () => <div data-testid='mock-acp-model-selector' />,
}));

vi.mock('@/renderer/pages/conversation/components/ChatSlider.tsx', () => ({
  default: () => <div>slider</div>,
}));

vi.mock('@/renderer/pages/cron', () => ({
  CronJobManager: () => <div>cron</div>,
}));

vi.mock('@/renderer/hooks/agent/usePresetAssistantInfo', () => ({
  resolveAssistantConfigId: () => undefined,
  usePresetAssistantInfo: () => ({ info: undefined, isLoading: false }),
}));

vi.mock('@/renderer/hooks/context/LayoutContext', () => ({
  useLayoutContext: () => layoutState,
}));

vi.mock('react-router-dom', () => ({
  Navigate: ({ to }: { to: string }) => <div data-testid='mock-navigate-to'>{to}</div>,
  useNavigate: () => vi.fn(),
}));

vi.mock('@/renderer/pages/conversation/Preview', () => ({
  usePreviewContext: () => ({ openPreview: vi.fn() }),
}));

import ChatConversation from '@/renderer/pages/conversation/components/ChatConversation';

const makeConversation = (type: 'acp' | 'aionrs' | 'gemini'): TChatConversation =>
  ({
    id: `conv-${type}`,
    user_id: 'user-1',
    name: `${type} chat`,
    type,
    model: {},
    extra: { workspace: '/tmp/aionui-width', backend: type === 'acp' ? 'claude' : undefined },
    status: 'finished',
    source: 'aionui',
    created_at: 1,
    modified_at: 1,
    pinned: false,
  }) as TChatConversation;

beforeEach(() => {
  for (const key of Object.keys(configMock.values)) delete configMock.values[key];
  layoutState.isMobile = false;
});

describe('ChatContentWidthFrame wrapping (P5-1467)', () => {
  it('wraps the ACP conversation in the medium chat frame by default', () => {
    render(<ChatConversation conversation={makeConversation('acp')} />);
    const frame = screen.getByTestId('chat-content-measure');
    expect(frame).toHaveAttribute('data-width-mode', 'medium');
    expect(frame).toHaveAttribute('data-max-width', '960');
    expect(frame.style.maxWidth).toBe('960px');
    expect(frame).toContainElement(screen.getByTestId('mock-acp-chat'));
  });

  it('applies the stored new-key tier and falls back to the legacy team key', () => {
    configMock.values['chat.contentWidth'] = 'wide';
    const { unmount } = render(<ChatConversation conversation={makeConversation('acp')} />);
    expect(screen.getByTestId('chat-content-measure')).toHaveAttribute('data-max-width', '1200');
    unmount();

    delete configMock.values['chat.contentWidth'];
    configMock.values['team.contentWidth'] = 'narrow';
    render(<ChatConversation conversation={makeConversation('acp')} />);
    const frame = screen.getByTestId('chat-content-measure');
    expect(frame).toHaveAttribute('data-width-mode', 'narrow');
    expect(frame).toHaveAttribute('data-max-width', '720');
  });

  it('wraps the aionrs conversation in the same frame', () => {
    render(<ChatConversation conversation={makeConversation('aionrs')} />);
    const frame = screen.getByTestId('chat-content-measure');
    expect(frame).toHaveAttribute('data-width-mode', 'medium');
    expect(frame).toContainElement(screen.getByTestId('mock-aionrs-chat'));
  });

  it('forces full width on mobile regardless of the stored tier', () => {
    layoutState.isMobile = true;
    configMock.values['chat.contentWidth'] = 'narrow';
    render(<ChatConversation conversation={makeConversation('acp')} />);
    const frame = screen.getByTestId('chat-content-measure');
    expect(frame).toHaveAttribute('data-width-mode', 'full');
    expect(frame).toHaveAttribute('data-max-width', 'none');
    expect(frame.style.maxWidth).toBe('');
  });

  it('wraps legacy read-only conversations outside the chat-surface container', () => {
    render(<ChatConversation conversation={makeConversation('gemini')} />);
    const frame = screen.getByTestId('chat-content-measure');
    const container = frame.querySelector('.chat-surface-container');
    expect(container).not.toBeNull();
    expect(container).toContainElement(screen.getByText('message history'));
    expect(frame).not.toHaveClass('chat-surface-container');
  });
});
