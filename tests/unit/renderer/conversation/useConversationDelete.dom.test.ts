/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TChatConversation } from '@/common/config/storage';

const { confirmMock, removeMock, successMock, errorMock, emitMock } = vi.hoisted(() => ({
  confirmMock: vi.fn(),
  removeMock: vi.fn(async () => true),
  successMock: vi.fn(),
  errorMock: vi.fn(),
  emitMock: vi.fn(),
}));

vi.mock('@arco-design/web-react', () => ({
  Modal: { confirm: confirmMock },
  Message: { success: successMock, error: errorMock },
}));

vi.mock('@/common', () => ({
  ipcBridge: { conversation: { remove: { invoke: removeMock } } },
}));

vi.mock('@/renderer/utils/emitter', () => ({
  emitter: { emit: emitMock },
}));

import { useConversationDelete } from '@/renderer/pages/conversation/GroupedHistory/hooks/useConversationDelete';

const conversation = { id: 'conv-a', name: 'Old report' } as TChatConversation;
const other = { id: 'conv-b', name: 'Other' } as TChatConversation;
const t = (key: string, options?: Record<string, unknown>) => (options ? `${key}:${JSON.stringify(options)}` : key);

const setup = (overrides: { conversations?: TChatConversation[]; activeId?: string } = {}) => {
  const navigate = vi.fn();
  const { result } = renderHook(() =>
    useConversationDelete({
      conversations: overrides.conversations ?? [other, conversation],
      activeId: overrides.activeId,
      navigate,
      t: t as never,
    })
  );
  return { trigger: result.current, navigate };
};

beforeEach(() => {
  confirmMock.mockClear();
  removeMock.mockClear();
  successMock.mockClear();
  errorMock.mockClear();
  emitMock.mockClear();
});

describe('useConversationDelete', () => {
  it('shows a permanent-delete confirmation naming the conversation', () => {
    const { trigger } = setup();
    trigger(conversation);

    const config = confirmMock.mock.calls[0][0];
    expect(config.title).toBe('conversation.history.deleteConfirmTitle');
    expect(config.content).toContain('Old report');
    expect(config.okButtonProps).toEqual({ status: 'danger' });
    expect(config.okText).toBe('conversation.history.deletePermanently');
    // Confirming is required: nothing is deleted until onOk runs.
    expect(removeMock).not.toHaveBeenCalled();
  });

  it('deletes on confirm, refreshes the list and reports success', async () => {
    const { trigger, navigate } = setup({ activeId: 'conv-b' });
    trigger(conversation);
    const config = confirmMock.mock.calls[0][0];

    await config.onOk();

    expect(removeMock).toHaveBeenCalledWith({ id: 'conv-a' });
    expect(emitMock).toHaveBeenCalledWith('chat.history.refresh');
    expect(successMock).toHaveBeenCalledWith('conversation.history.deleteSuccess');
    // The deleted conversation was not the one being viewed.
    expect(navigate).not.toHaveBeenCalled();
  });

  it('navigates to the neighbouring conversation when the open one is deleted', async () => {
    const { trigger, navigate } = setup({ activeId: 'conv-a' });
    trigger(conversation);
    await confirmMock.mock.calls[0][0].onOk();

    expect(navigate).toHaveBeenCalledWith('/conversation/conv-b', { replace: true });
  });

  it('falls back to /guid when no conversation is left', async () => {
    const { trigger, navigate } = setup({ conversations: [conversation], activeId: 'conv-a' });
    trigger(conversation);
    await confirmMock.mock.calls[0][0].onOk();

    expect(navigate).toHaveBeenCalledWith('/guid', { replace: true });
  });

  it('surfaces the backend reason and keeps the dialog open on failure', async () => {
    removeMock.mockRejectedValueOnce(new Error('backend said no'));
    const { trigger } = setup();
    trigger(conversation);

    await expect(confirmMock.mock.calls[0][0].onOk()).rejects.toThrow('backend said no');
    expect(errorMock).toHaveBeenCalledWith(expect.stringContaining('backend said no'));
    expect(successMock).not.toHaveBeenCalled();
  });
});
