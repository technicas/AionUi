/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * BUG-150: useMessageLstCache catches up missed messages on reconnect/visible.
 *
 * @vitest-environment jsdom
 */

import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TMessage } from '@/common/chat/chatLib';
import {
  ChatKeyProvider,
  MessageListLoadingProvider,
  MessageListProvider,
  MessagePaginationProvider,
  useMessageList,
  useMessageLstCache,
  useMessagePaginationState,
} from '@/renderer/pages/conversation/Messages/hooks';

const mockState = vi.hoisted(() => {
  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  const subscribe = (name: string, cb: (payload: unknown) => void) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name)!.add(cb);
    return () => {
      listeners.get(name)?.delete(cb);
    };
  };
  return {
    listeners,
    invoke: vi.fn(),
    subscribe,
  };
});

vi.mock('@/common', () => {
  const channel = (name: string) => ({
    on: (cb: (payload: unknown) => void) => mockState.subscribe(name, cb),
  });
  return {
    ipcBridge: {
      database: { getConversationMessages: { invoke: mockState.invoke } },
      conversation: {
        userCreated: channel('userCreated'),
        statusChanged: channel('statusChanged'),
        turnCompleted: channel('turnCompleted'),
      },
      realtime: { reconnected: channel('reconnected') },
    },
  };
});

const emit = (name: string, payload: unknown = {}) => {
  for (const cb of mockState.listeners.get(name) ?? []) cb(payload);
};

const msg = (id: string, created_at = 1): TMessage =>
  ({
    id,
    msg_id: id,
    conversation_id: 'conv-1',
    type: 'text',
    position: 'left',
    created_at,
    content: { content: id },
  }) as TMessage;

const page = (
  items: TMessage[],
  overrides: Partial<{
    oldest_cursor: string | null;
    newest_cursor: string | null;
    has_more_before: boolean;
    has_more_after: boolean;
  }> = {}
) => ({
  items,
  oldest_cursor: 'o1',
  newest_cursor: 'n1',
  has_more_before: false,
  has_more_after: false,
  ...overrides,
});

const Probe: React.FC = () => {
  useMessageLstCache('conv-1');
  const list = useMessageList();
  const pagination = useMessagePaginationState();
  return (
    <div>
      <div data-testid='list'>{list.map((item) => item.id).join(',')}</div>
      <div data-testid='oldest'>{pagination.oldestCursor ?? ''}</div>
      <div data-testid='newest'>{pagination.newestCursor ?? ''}</div>
      <div data-testid='has-more-after'>{String(pagination.hasMoreAfter)}</div>
    </div>
  );
};

const renderProbe = () =>
  render(
    <MessageListProvider value={[]}>
      <MessageListLoadingProvider value={false}>
        <MessagePaginationProvider
          value={{ hasMoreBefore: false, hasMoreAfter: false, isLoadingBefore: false, isLoadingAnchor: false }}
        >
          <ChatKeyProvider value='conv-1'>
            <Probe />
          </ChatKeyProvider>
        </MessagePaginationProvider>
      </MessageListLoadingProvider>
    </MessageListProvider>
  );

describe('useMessageLstCache reconnect/visible catch-up (BUG-150)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.listeners.clear();
    mockState.invoke.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads the latest page on mount and pulls missed messages with after on reconnect', async () => {
    mockState.invoke
      .mockResolvedValueOnce(page([msg('m1')], { oldest_cursor: 'o1', newest_cursor: 'n1' }))
      .mockResolvedValueOnce(
        page([msg('m2', 2)], { oldest_cursor: 'a-oldest', newest_cursor: 'a-newest', has_more_after: false })
      );

    renderProbe();
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1'));

    act(() => emit('reconnected', { timestamp: Date.now() }));

    await waitFor(() => expect(mockState.invoke).toHaveBeenCalledTimes(2));
    expect(mockState.invoke).toHaveBeenLastCalledWith({
      conversation_id: 'conv-1',
      limit: 200,
      after: 'n1',
      content_mode: 'compact',
    });
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1,m2'));
    expect(screen.getByTestId('oldest')).toHaveTextContent('o1');
    expect(screen.getByTestId('newest')).toHaveTextContent('a-newest');
    expect(screen.getByTestId('has-more-after')).toHaveTextContent('false');
  });

  it('follows has_more_after pages until the catch-up cursor reaches the latest message', async () => {
    mockState.invoke
      .mockResolvedValueOnce(page([msg('m1')], { newest_cursor: 'n1' }))
      .mockResolvedValueOnce(page([msg('m2', 2)], { newest_cursor: 'n2', has_more_after: true }))
      .mockResolvedValueOnce(page([msg('m3', 3)], { newest_cursor: 'n3', has_more_after: false }));

    renderProbe();
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1'));

    act(() => emit('reconnected', { timestamp: Date.now() }));

    await waitFor(() => expect(mockState.invoke).toHaveBeenCalledTimes(3));
    expect(mockState.invoke).toHaveBeenNthCalledWith(2, {
      conversation_id: 'conv-1',
      limit: 200,
      after: 'n1',
      content_mode: 'compact',
    });
    expect(mockState.invoke).toHaveBeenNthCalledWith(3, {
      conversation_id: 'conv-1',
      limit: 200,
      after: 'n2',
      content_mode: 'compact',
    });
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1,m2,m3'));
    expect(screen.getByTestId('newest')).toHaveTextContent('n3');
  });

  it('triggers catch-up when the document becomes visible', async () => {
    mockState.invoke
      .mockResolvedValueOnce(page([msg('m1')], { newest_cursor: 'n1' }))
      .mockResolvedValueOnce(page([msg('m2', 2)], { newest_cursor: 'n2' }));

    renderProbe();
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1'));

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(mockState.invoke).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1,m2'));
  });

  it('coalesces concurrent reconnect/visible triggers into a single in-flight request', async () => {
    let resolveSecond: ((value: ReturnType<typeof page>) => void) | undefined;
    const secondCall = new Promise<ReturnType<typeof page>>((resolve) => {
      resolveSecond = resolve;
    });
    mockState.invoke
      .mockResolvedValueOnce(page([msg('m1')], { newest_cursor: 'n1' }))
      .mockReturnValueOnce(secondCall)
      .mockResolvedValueOnce(page([msg('m2', 2)], { newest_cursor: 'n2' }));

    renderProbe();
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1'));

    act(() => {
      emit('reconnected', { timestamp: Date.now() });
      emit('reconnected', { timestamp: Date.now() });
    });
    await waitFor(() => expect(mockState.invoke).toHaveBeenCalledTimes(2));
    expect(mockState.invoke).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecond?.(page([msg('m2', 2)], { newest_cursor: 'n2' }));
      await secondCall;
    });

    await waitFor(() => expect(mockState.invoke).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.getByTestId('list')).toHaveTextContent('m1,m2'));
  });
});
