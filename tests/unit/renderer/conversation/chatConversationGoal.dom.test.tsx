import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TChatConversation } from '@/common/config/storage';

const goalMocks = vi.hoisted(() => ({
  get: vi.fn(async () => ({ conversation_id: 'conv-acp', goal: null })),
}));

vi.mock('@/common', async () => {
  const actual = await vi.importActual<typeof import('@/common')>('@/common');
  return {
    ...actual,
    ipcBridge: {
      ...actual.ipcBridge,
      conversationGoal: {
        ...actual.ipcBridge.conversationGoal,
        get: { invoke: (...args: unknown[]) => goalMocks.get(...args) },
        stateChanged: { on: () => vi.fn() },
        continued: { on: () => vi.fn() },
        stopped: { on: () => vi.fn() },
      },
      realtime: { ...actual.ipcBridge.realtime, reconnected: { on: () => vi.fn() } },
    },
  };
});

vi.mock('@/renderer/pages/conversation/Messages/MessageList', () => ({
  default: () => <div>message history</div>,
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
      <div data-testid='chat-header-extra'>{headerExtra}</div>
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
  useLayoutContext: () => ({ isMobile: false }),
}));
vi.mock('react-router-dom', () => ({
  Navigate: ({ to }: { to: string }) => <div data-testid='mock-navigate-to'>{to}</div>,
  useNavigate: () => vi.fn(),
}));
vi.mock('@/renderer/pages/conversation/Preview', () => ({
  usePreviewContext: () => ({ openPreview: vi.fn() }),
}));

import ChatConversation from '@/renderer/pages/conversation/components/ChatConversation';

const makeConversation = (overrides: Partial<TChatConversation> = {}): TChatConversation =>
  ({
    id: 'conv-acp',
    user_id: 'user-1',
    name: 'Goal chat',
    type: 'acp',
    source: 'aionui',
    model: {},
    extra: { workspace: '/tmp/aionui-goal' },
    status: 'finished',
    created_at: 1,
    modified_at: 1,
    pinned: false,
    ...overrides,
  }) as TChatConversation;

describe('ChatConversation solo Goal entry', () => {
  beforeEach(() => {
    goalMocks.get.mockReset();
    goalMocks.get.mockResolvedValue({ conversation_id: 'conv-acp', goal: null });
  });

  afterEach(() => {
    cleanup();
  });

  it('mounts the Goal status as the first headerExtra item for supported solo chats', async () => {
    render(<ChatConversation conversation={makeConversation()} />);
    const status = await screen.findByTestId('goal-status');
    const slot = screen.getByTestId('chat-header-extra');
    expect(screen.getAllByTestId('goal-status')).toHaveLength(1);
    expect(slot.firstElementChild?.firstElementChild).toBe(status);
    expect(slot.firstElementChild?.parentElement).toBe(slot);
    expect(status).toHaveAttribute('data-kind', 'empty');
  });

  it('mounts the Goal status first in the aionrs header too', async () => {
    goalMocks.get.mockResolvedValue({ conversation_id: 'conv-aionrs', goal: null });
    render(<ChatConversation conversation={makeConversation({ id: 'conv-aionrs', type: 'aionrs' })} />);
    const status = await screen.findByTestId('goal-status');
    const slot = screen.getByTestId('chat-header-extra');
    const wrapper = slot.firstElementChild;
    expect(wrapper?.firstElementChild).toBe(status);
  });

  it('does not mount the Goal entry for channel conversations and never calls GET', async () => {
    render(
      <ChatConversation
        conversation={makeConversation({ id: 'conv-channel', source: 'telegram', channel_chat_id: 'tg-1' })}
      />
    );
    await screen.findByTestId('mock-acp-chat');
    expect(screen.queryByTestId('goal-status')).toBeNull();
    await waitFor(() => expect(goalMocks.get).not.toHaveBeenCalled());
  });
});
