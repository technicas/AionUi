import type { IConfirmation, TMessage } from '@/common/chat/chatLib';
import type { IResponseMessage } from '@/common/adapter/ipcBridge';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listMock = vi.fn();
type RemoveEvent = { conversation_id: string; id: string; call_id?: string };
const removeOnMock = vi.fn((_handler: (event: RemoveEvent) => void) => () => {});
let streamHandler: ((message: IResponseMessage) => void) | undefined;
let removeHandler: ((event: RemoveEvent) => void) | undefined;
const responseStreamOnMock = vi.fn((handler: (message: IResponseMessage) => void) => {
  streamHandler = handler;
  return () => {
    streamHandler = undefined;
  };
});

vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: {
      confirmation: {
        list: { invoke: (...args: unknown[]) => listMock(...args) },
        remove: {
          on: (handler: (event: RemoveEvent) => void) => {
            removeHandler = handler;
            return removeOnMock(handler);
          },
        },
      },
      responseStream: {
        on: (handler: (message: IResponseMessage) => void) => responseStreamOnMock(handler),
      },
    },
  },
}));

let messages: TMessage[] = [];
const updateMessageListMock = vi.fn((updater: TMessage[] | ((list: TMessage[]) => TMessage[])) => {
  messages = typeof updater === 'function' ? updater(messages) : updater;
});

vi.mock('@/renderer/pages/conversation/Messages/hooks', () => ({
  useUpdateMessageList: () => updateMessageListMock,
}));

import {
  isConfirmationStreamMessage,
  usePendingConfirmationsRecovery,
} from '@/renderer/pages/conversation/Messages/usePendingConfirmationsRecovery';

const confirmation = (id: string): IConfirmation<string> => ({
  id,
  call_id: id,
  title: `Request ${id}`,
  description: `Confirm ${id}`,
  command_type: 'edit',
  options: [{ label: 'Allow', value: 'allow_once' }],
});

const permissionFrame = (conversation_id: string, type = 'acp_permission'): IResponseMessage => ({
  type,
  data: { id: 'call-1', call_id: 'call-1' },
  msg_id: 'msg-1',
  conversation_id,
});

describe('isConfirmationStreamMessage', () => {
  it('recognizes permission, acp_permission, ask, plan_approval and elicitation frames only', () => {
    expect(isConfirmationStreamMessage('permission')).toBe(true);
    expect(isConfirmationStreamMessage('acp_permission')).toBe(true);
    expect(isConfirmationStreamMessage('ask')).toBe(true);
    expect(isConfirmationStreamMessage('plan_approval')).toBe(true);
    expect(isConfirmationStreamMessage('elicitation')).toBe(true);
    expect(isConfirmationStreamMessage('text')).toBe(false);
    expect(isConfirmationStreamMessage(undefined)).toBe(false);
  });
});

describe('usePendingConfirmationsRecovery live backfill', () => {
  beforeEach(() => {
    messages = [];
    streamHandler = undefined;
    removeHandler = undefined;
    listMock.mockReset().mockResolvedValue([]);
    removeOnMock.mockClear();
    responseStreamOnMock.mockClear();
    updateMessageListMock.mockClear();
  });

  it('refreshes confirmation.list when a permission frame arrives for this conversation', async () => {
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));
    expect(listMock).toHaveBeenLastCalledWith({ conversation_id: 'conv-1' });

    listMock.mockResolvedValue([confirmation('call-1')]);

    act(() => {
      streamHandler?.(permissionFrame('conv-1'));
    });

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(messages).toHaveLength(1));
    const first = messages[0];
    expect(first.type).toBe('permission');
    expect(first.type === 'permission' ? first.content.call_id : undefined).toBe('call-1');
  });

  it('ignores frames for other conversations and non-confirmation types', async () => {
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));

    act(() => {
      streamHandler?.(permissionFrame('conv-2'));
      streamHandler?.(permissionFrame('conv-1', 'text'));
    });

    expect(listMock).toHaveBeenCalledTimes(1);
  });

  it('dedupes by call_id when the same confirmation is returned repeatedly', async () => {
    listMock.mockResolvedValue([confirmation('call-1')]);
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));

    await waitFor(() => expect(messages).toHaveLength(1));

    act(() => {
      streamHandler?.(permissionFrame('conv-1'));
    });

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(messages).toHaveLength(1);
  });

  it('refreshes confirmation.list and rebuilds the plan approval card on a plan_approval frame', async () => {
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));
    listMock.mockResolvedValue([
      {
        ...confirmation('plan-call-1'),
        action: 'PlanApproval',
        title: 'ExitPlanMode',
        plan: { plan: '# Plan body', plan_path: '.aionrs/plans/s1.md' },
      },
    ]);

    act(() => {
      streamHandler?.({
        type: 'plan_approval',
        data: { session_id: 'conv-1', request_id: 'plan-call-1', plan: '# Plan body' },
        msg_id: 'msg-plan-1',
        conversation_id: 'conv-1',
      } as IResponseMessage);
    });

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(messages).toHaveLength(1));
    const first = messages[0];
    expect(first.type).toBe('plan_approval');
    expect(first.type === 'plan_approval' ? first.content.request_id : undefined).toBe('plan-call-1');
    expect(first.type === 'plan_approval' ? first.content.plan : undefined).toBe('# Plan body');

    act(() => {
      removeHandler?.({ conversation_id: 'conv-1', id: 'plan-call-1' });
    });
    expect(messages).toHaveLength(0);
  });

  it('refreshes confirmation.list on an elicitation frame and marks it expired on remove', async () => {
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));
    listMock.mockResolvedValue([
      {
        ...confirmation('elicit-call-1'),
        action: 'Elicitation',
        title: 'MCP elicitation',
        elicitation: { server: 'aionui-cua', message: 'Allow CUA?', requested_schema: { type: 'object' } },
      },
    ]);

    act(() => {
      streamHandler?.({
        type: 'elicitation',
        data: {
          session_id: 'conv-1',
          request_id: 'elicit-call-1',
          server: 'aionui-cua',
          message: 'Allow CUA?',
          requested_schema: { type: 'object' },
        },
        msg_id: 'msg-elicit-1',
        conversation_id: 'conv-1',
      } as IResponseMessage);
    });

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(messages).toHaveLength(1));
    const first = messages[0];
    expect(first.type).toBe('elicitation');
    expect(first.type === 'elicitation' ? first.content.request_id : undefined).toBe('elicit-call-1');

    act(() => {
      removeHandler?.({ conversation_id: 'conv-1', id: 'elicit-call-1' });
    });
    // The elicitation card stays (so the user sees it is no longer answerable) and flips to expired.
    expect(messages).toHaveLength(1);
    const after = messages[0];
    expect(after.type).toBe('elicitation');
    expect(after.type === 'elicitation' ? after.content.expired : undefined).toBe(true);
  });

  it('does not append anything for a frame when the backend reports no pending confirmation', async () => {
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(1));

    act(() => {
      streamHandler?.(permissionFrame('conv-1'));
    });

    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(2));
    expect(messages).toHaveLength(0);
  });

  it('removes a permission card by the remove event call_id when the id differs', async () => {
    listMock.mockResolvedValue([
      {
        ...confirmation('conf-1'),
        id: 'conf-1',
        call_id: 'call-real-1',
      },
    ]);
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));
    await waitFor(() => expect(messages).toHaveLength(1));
    const card = messages[0];
    expect(card.type === 'permission' ? card.content.id : undefined).toBe('conf-1');
    expect(card.type === 'permission' ? card.content.call_id : undefined).toBe('call-real-1');

    act(() => {
      removeHandler?.({ conversation_id: 'conv-1', id: 'conf-other', call_id: 'call-real-1' });
    });
    expect(messages).toHaveLength(0);
  });

  it('still removes a card from a legacy id-only remove payload', async () => {
    listMock.mockResolvedValue([confirmation('conf-legacy-1')]);
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));
    await waitFor(() => expect(messages).toHaveLength(1));

    act(() => {
      removeHandler?.({ conversation_id: 'conv-1', id: 'conf-legacy-1' });
    });
    expect(messages).toHaveLength(0);
  });

  it('expires an elicitation by the remove event call_id when the id differs', async () => {
    listMock.mockResolvedValue([
      {
        ...confirmation('conf-elicit-1'),
        id: 'conf-elicit-1',
        call_id: 'call-elicit-1',
        action: 'Elicitation',
        title: 'MCP elicitation',
        elicitation: { server: 'aionui-cua', message: 'Allow CUA?', requested_schema: { type: 'object' } },
      },
    ]);
    renderHook(() => usePendingConfirmationsRecovery('conv-1'));
    await waitFor(() => expect(messages).toHaveLength(1));

    act(() => {
      removeHandler?.({ conversation_id: 'conv-1', id: 'conf-other', call_id: 'call-elicit-1' });
    });
    expect(messages).toHaveLength(1);
    const after = messages[0];
    expect(after.type === 'elicitation' ? after.content.expired : undefined).toBe(true);
  });
});
