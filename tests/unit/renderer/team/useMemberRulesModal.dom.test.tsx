/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import type { TeamAssistant } from '@/common/types/team/teamTypes';

const { messageSuccessMock, messageErrorMock } = vi.hoisted(() => ({
  messageSuccessMock: vi.fn(),
  messageErrorMock: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');
  return {
    ...actual,
    Message: { ...actual.Message, success: messageSuccessMock, error: messageErrorMock },
  };
});

import { useMemberRulesModal } from '@/renderer/pages/team/utils/memberRules';

const member = (overrides: Partial<TeamAssistant> = {}): TeamAssistant => ({
  slot_id: 'worker-slot',
  conversation_id: 'worker-conv',
  role: 'teammate',
  assistant_id: 'assistant-1',
  assistant_name: 'Worker',
  assistant_backend: 'claude',
  status: 'idle',
  member_rules: 'Existing rules',
  ...overrides,
});

const deferred = () => {
  let resolve: () => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('useMemberRulesModal (P5-1586)', () => {
  beforeEach(() => {
    messageSuccessMock.mockReset();
    messageErrorMock.mockReset();
  });

  it('opens only for a member that exists in the roster', () => {
    const workers = [member()];
    const { result } = renderHook(() =>
      useMemberRulesModal({ assistants: workers, updateAssistantRules: vi.fn(async () => undefined) })
    );

    act(() => result.current.openForSlot('missing-slot'));
    expect(result.current.open).toBe(false);

    act(() => result.current.openForSlot('worker-slot'));
    expect(result.current.open).toBe(true);
    expect(result.current.initialRules).toBe('Existing rules');
    expect(result.current.disabledReason).toBeUndefined();
  });

  it('closes itself when the open member disappears from the roster', () => {
    const updateAssistantRules = vi.fn(async () => undefined);
    const { result, rerender } = renderHook(
      ({ assistants }) => useMemberRulesModal({ assistants, updateAssistantRules }),
      { initialProps: { assistants: [member()] } }
    );

    act(() => result.current.openForSlot('worker-slot'));
    expect(result.current.open).toBe(true);

    rerender({ assistants: [] });
    expect(result.current.open).toBe(false);

    // The stale slot id was cleared, so the modal stays closed if the roster returns.
    rerender({ assistants: [member()] });
    expect(result.current.open).toBe(false);
  });

  it('shows the no-assistant reason for a member without an assistant binding', () => {
    const bare = [member({ slot_id: 'bare-slot', assistant_id: undefined, member_rules: undefined })];
    const { result } = renderHook(() =>
      useMemberRulesModal({ assistants: bare, updateAssistantRules: vi.fn(async () => undefined) })
    );

    act(() => result.current.openForSlot('bare-slot'));
    expect(result.current.open).toBe(true);
    expect(result.current.disabledReason).toBe('This member has no assistant bound, so its rules cannot be edited.');
  });

  it('sends one PATCH when save is triggered twice while the first is still in flight (P2-1)', async () => {
    const pending = deferred();
    const updateAssistantRules = vi.fn(() => pending.promise);
    const { result } = renderHook(() => useMemberRulesModal({ assistants: [member()], updateAssistantRules }));

    act(() => result.current.openForSlot('worker-slot'));

    let first: Promise<void> = Promise.resolve();
    let second: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.save('New rules');
      second = result.current.save('New rules');
    });

    expect(result.current.saving).toBe(true);
    expect(updateAssistantRules).toHaveBeenCalledTimes(1);
    expect(updateAssistantRules).toHaveBeenCalledWith('worker-slot', 'New rules');

    // Cancel is ignored while the request is in flight.
    act(() => result.current.cancel());
    expect(result.current.open).toBe(true);

    await act(async () => {
      pending.resolve();
      await Promise.all([first, second]);
    });

    expect(updateAssistantRules).toHaveBeenCalledTimes(1);
    expect(result.current.saving).toBe(false);
    expect(result.current.open).toBe(false);
    expect(messageSuccessMock).toHaveBeenCalledWith('Member rules saved');
    expect(messageErrorMock).not.toHaveBeenCalled();
  });

  it('toasts the backend error message and keeps the modal open on failure (P2-2)', async () => {
    const backendError = new BackendHttpError({
      method: 'PATCH',
      path: '/api/teams/team-1/agents/worker-slot/rules',
      status: 400,
      body: { code: 'INVALID_REQUEST', error: 'member rules exceed 32000 characters' },
    });
    const updateAssistantRules = vi.fn(async () => {
      throw backendError;
    });
    const { result } = renderHook(() => useMemberRulesModal({ assistants: [member()], updateAssistantRules }));

    act(() => result.current.openForSlot('worker-slot'));
    await act(async () => {
      await result.current.save('Too long');
    });

    expect(messageErrorMock).toHaveBeenCalledWith('Failed to save member rules: member rules exceed 32000 characters');
    expect(messageSuccessMock).not.toHaveBeenCalled();
    expect(result.current.open).toBe(true);
    expect(result.current.saving).toBe(false);

    // The failure reset the in-flight guard: a retry can save.
    updateAssistantRules.mockResolvedValueOnce(undefined);
    await act(async () => {
      await result.current.save('Fixed');
    });
    expect(updateAssistantRules).toHaveBeenCalledTimes(2);
    expect(result.current.open).toBe(false);
  });

  it('falls back to the plain error message for non-backend failures', async () => {
    const updateAssistantRules = vi.fn(async () => {
      throw new Error('network down');
    });
    const { result } = renderHook(() => useMemberRulesModal({ assistants: [member()], updateAssistantRules }));

    act(() => result.current.openForSlot('worker-slot'));
    await act(async () => {
      await result.current.save('Rules');
    });

    expect(messageErrorMock).toHaveBeenCalledWith('Failed to save member rules: network down');
  });

  it('refuses to send rules above the 32000 character limit', async () => {
    const updateAssistantRules = vi.fn(async () => undefined);
    const { result } = renderHook(() => useMemberRulesModal({ assistants: [member()], updateAssistantRules }));

    act(() => result.current.openForSlot('worker-slot'));
    await act(async () => {
      await result.current.save('a'.repeat(32001));
    });

    expect(updateAssistantRules).not.toHaveBeenCalled();
    expect(result.current.open).toBe(true);
  });

  it('exposes the member display name for the modal title and omits it when blank (P5-1609)', () => {
    const assistants = [member(), member({ slot_id: 'blank-slot', assistant_name: '   ' })];
    const { result } = renderHook(() =>
      useMemberRulesModal({ assistants, updateAssistantRules: vi.fn(async () => undefined) })
    );

    act(() => result.current.openForSlot('worker-slot'));
    expect(result.current.memberName).toBe('Worker');

    act(() => result.current.openForSlot('blank-slot'));
    expect(result.current.memberName).toBeUndefined();
  });

  it('closes without PATCHing when the trimmed rules are unchanged, but still PATCHes a clear (P5-1609)', async () => {
    const updateAssistantRules = vi.fn(async () => undefined);
    const { result } = renderHook(() => useMemberRulesModal({ assistants: [member()], updateAssistantRules }));

    act(() => result.current.openForSlot('worker-slot'));
    await act(async () => {
      await result.current.save('  Existing rules  ');
    });
    expect(updateAssistantRules).not.toHaveBeenCalled();
    expect(result.current.open).toBe(false);
    expect(messageSuccessMock).not.toHaveBeenCalled();

    // Clearing (non-empty → empty) is a real change and must still send the PATCH.
    act(() => result.current.openForSlot('worker-slot'));
    await act(async () => {
      await result.current.save('');
    });
    expect(updateAssistantRules).toHaveBeenCalledTimes(1);
    expect(updateAssistantRules).toHaveBeenCalledWith('worker-slot', '');
    expect(result.current.open).toBe(false);
  });
});
