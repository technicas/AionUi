/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const searchInvokeMock = vi.fn();
const navigateMock = vi.fn();

vi.mock('@/common', () => ({
  ipcBridge: {
    database: {
      searchConversationMessages: {
        invoke: (...args: unknown[]) => searchInvokeMock(...args),
      },
    },
  },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => navigateMock,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

vi.mock('@/renderer/components/base/AionModal', () => ({
  default: ({ visible, children }: { visible: boolean; children?: React.ReactNode }) =>
    visible ? <div data-testid='search-modal'>{children}</div> : null,
}));

vi.mock('@/renderer/components/base', () => ({
  AionSearchInput: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  }) => (
    <input
      data-testid='search-input'
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  ),
}));

vi.mock('@/renderer/hooks/agent/usePresetAssistantInfo', () => ({
  usePresetAssistantInfo: () => ({ info: undefined, isLoading: false }),
}));

vi.mock('@/renderer/utils/model/agentLogo', () => ({
  useAgentLogos: () => ({}),
}));

vi.mock('@/renderer/components/agent/ThemedLogo', () => ({
  default: () => <span data-testid='themed-logo' />,
}));

vi.mock('@/renderer/pages/conversation/utils/conversationAssistantIdentity', () => ({
  resolveConversationLeadingMark: () => ({ kind: 'message' }),
}));

import ConversationSearchPopover from '@/renderer/pages/conversation/GroupedHistory/ConversationSearchPopover';

const searchItem = (id: string, extra: Record<string, unknown>) => ({
  message_id: `msg-${id}`,
  message_type: 'text',
  message_created_at: 1_700_000_000_000,
  preview_text: `preview ${id}`,
  conversation: {
    id,
    name: `Conversation ${id}`,
    type: 'acp',
    status: 'finished',
    source: 'aionui',
    pinned: false,
    created_at: 1,
    modified_at: 1,
    extra,
  },
});

beforeEach(() => {
  searchInvokeMock.mockReset();
  navigateMock.mockReset();
  window.localStorage.clear();
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      addEventListener: vi.fn(),
      addListener: vi.fn(),
      dispatchEvent: vi.fn(),
      matches: false,
      media: query,
      onchange: null,
      removeEventListener: vi.fn(),
      removeListener: vi.fn(),
    })),
    writable: true,
  });
});

afterEach(() => {
  cleanup();
});

describe('ConversationSearchPopover team navigation (BUG-191)', () => {
  it('opens a team-owned conversation on its team page and a normal conversation on its chat page', async () => {
    searchInvokeMock.mockResolvedValue({
      items: [searchItem('conv-team', { team_id: 'team-1' }), searchItem('conv-plain', {})],
      has_more: false,
    });

    render(<ConversationSearchPopover />);

    fireEvent.click(screen.getByLabelText('conversation.historySearch.tooltip'));
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'preview' } });

    await waitFor(() => expect(searchInvokeMock).toHaveBeenCalledWith(expect.objectContaining({ keyword: 'preview' })));

    fireEvent.click(await screen.findByText('Conversation conv-team'));

    await waitFor(() =>
      expect(navigateMock).toHaveBeenCalledWith(
        '/team/team-1',
        expect.objectContaining({
          state: expect.objectContaining({ targetMessageId: 'msg-conv-team', fromConversationSearch: true }),
        })
      )
    );

    fireEvent.click(screen.getByLabelText('conversation.historySearch.tooltip'));
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'preview' } });
    fireEvent.click(await screen.findByText('Conversation conv-plain'));

    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/conversation/conv-plain', expect.anything()));
  });
});
