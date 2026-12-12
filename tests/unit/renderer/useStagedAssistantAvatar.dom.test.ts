/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * staging 生命周期（#4265）：上传成功把 avatar 置为返回 url；换图删除上一次未消费的
 * 上传；取消删除当前 staging；保存成功（markConsumed）后取消不得再删。
 *
 * Staging lifecycle (#4265): a successful upload sets the avatar url; picking again deletes
 * the previous unconsumed upload; cancel deletes the current one; after markConsumed a
 * cancel must not delete anything.
 */

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const avatarServiceMocks = vi.hoisted(() => ({
  uploadAssistantAvatar: vi.fn(),
  deleteStagedAssistantAvatar: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/renderer/services/assistantAvatar', () => avatarServiceMocks);

import { useStagedAssistantAvatar } from '@/renderer/hooks/assistant/useStagedAssistantAvatar';

const staged = (id: string) => ({ upload_id: id, url: `/api/assistant-avatars/${id}`, expires_at: 0 });
const file = () => new File([new Uint8Array([1])], 'a.png', { type: 'image/png' });

describe('useStagedAssistantAvatar (#4265)', () => {
  beforeEach(() => {
    avatarServiceMocks.uploadAssistantAvatar.mockReset();
    avatarServiceMocks.deleteStagedAssistantAvatar.mockClear();
  });

  it('sets the avatar to the staged url and clears uploading afterwards', async () => {
    avatarServiceMocks.uploadAssistantAvatar.mockResolvedValue(staged('u1'));
    const setAvatar = vi.fn();
    const { result } = renderHook(() => useStagedAssistantAvatar(setAvatar));

    await act(async () => {
      await result.current.upload(file());
    });

    expect(setAvatar).toHaveBeenCalledWith('/api/assistant-avatars/u1');
    expect(result.current.uploading).toBe(false);
    expect(avatarServiceMocks.deleteStagedAssistantAvatar).not.toHaveBeenCalled();
  });

  it('deletes the previous unconsumed upload when the user picks again', async () => {
    avatarServiceMocks.uploadAssistantAvatar.mockResolvedValueOnce(staged('u1')).mockResolvedValueOnce(staged('u2'));
    const { result } = renderHook(() => useStagedAssistantAvatar(vi.fn()));

    await act(async () => {
      await result.current.upload(file());
    });
    await act(async () => {
      await result.current.upload(file());
    });

    expect(avatarServiceMocks.deleteStagedAssistantAvatar).toHaveBeenCalledWith('/api/assistant-avatars/u1');
    expect(avatarServiceMocks.deleteStagedAssistantAvatar).not.toHaveBeenCalledWith('/api/assistant-avatars/u2');
  });

  it('deletes the staged upload on cancel', async () => {
    avatarServiceMocks.uploadAssistantAvatar.mockResolvedValue(staged('u1'));
    const { result } = renderHook(() => useStagedAssistantAvatar(vi.fn()));

    await act(async () => {
      await result.current.upload(file());
    });
    act(() => {
      result.current.cancel();
    });

    expect(avatarServiceMocks.deleteStagedAssistantAvatar).toHaveBeenCalledWith('/api/assistant-avatars/u1');
  });

  it('does not delete anything after a successful save consumed the upload', async () => {
    avatarServiceMocks.uploadAssistantAvatar.mockResolvedValue(staged('u1'));
    const { result } = renderHook(() => useStagedAssistantAvatar(vi.fn()));

    await act(async () => {
      await result.current.upload(file());
    });
    act(() => {
      result.current.markConsumed();
      result.current.cancel();
    });

    expect(avatarServiceMocks.deleteStagedAssistantAvatar).not.toHaveBeenCalled();
  });

  it('surfaces upload failures and resets uploading', async () => {
    avatarServiceMocks.uploadAssistantAvatar.mockRejectedValue(new Error('boom'));
    const setAvatar = vi.fn();
    const { result } = renderHook(() => useStagedAssistantAvatar(setAvatar));

    await act(async () => {
      await expect(result.current.upload(file())).rejects.toThrow('boom');
    });

    expect(setAvatar).not.toHaveBeenCalled();
    expect(result.current.uploading).toBe(false);
  });
});
