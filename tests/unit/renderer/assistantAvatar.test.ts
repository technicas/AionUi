/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * #4265 头像 staging 客户端契约：POST multipart 到 `/api/assistant-avatars`，成功取
 * `data.url`；413/415 以 BackendHttpError 抛出；取消时 DELETE 只带 id，失败静默。
 *
 * #4265 avatar staging client: POST multipart to `/api/assistant-avatars`, return `data.url`;
 * 413/415 surface as BackendHttpError; cancel DELETEs by id and swallows failures.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

import {
  deleteStagedAssistantAvatar,
  stagedAvatarUploadId,
  uploadAssistantAvatar,
} from '@/renderer/services/assistantAvatar';

const JSON_RESPONSE = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const buildFile = () => new File([new Uint8Array([1, 2, 3])], 'avatar.png', { type: 'image/png' });

describe('uploadAssistantAvatar (#4265)', () => {
  afterEach(() => {
    fetchMock.mockReset();
  });

  it('posts multipart and returns the staging url', async () => {
    fetchMock.mockResolvedValue(
      JSON_RESPONSE(201, {
        success: true,
        data: { upload_id: 'u1', url: '/api/assistant-avatars/u1', expires_at: 1 },
      })
    );

    await expect(uploadAssistantAvatar(buildFile())).resolves.toEqual({
      upload_id: 'u1',
      url: '/api/assistant-avatars/u1',
      expires_at: 1,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/assistant-avatars');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('file')).toBeInstanceOf(File);
  });

  it('throws a BackendHttpError carrying 413 for an oversized image', async () => {
    fetchMock.mockResolvedValue(JSON_RESPONSE(413, { success: false, error: 'too large', code: 'PAYLOAD_TOO_LARGE' }));

    await expect(uploadAssistantAvatar(buildFile())).rejects.toMatchObject({
      name: 'BackendHttpError',
      status: 413,
    });
  });

  it('throws a BackendHttpError carrying 415 for an unsupported format', async () => {
    fetchMock.mockResolvedValue(
      JSON_RESPONSE(415, { success: false, error: 'unsupported', code: 'UNSUPPORTED_MEDIA_TYPE' })
    );

    await expect(uploadAssistantAvatar(buildFile())).rejects.toMatchObject({ status: 415 });
  });

  it('deletes the staging asset by id and ignores failures', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await deleteStagedAssistantAvatar('/api/assistant-avatars/abc123?x=1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain('/api/assistant-avatars/abc123');
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');

    fetchMock.mockRejectedValueOnce(new Error('network down'));
    await expect(deleteStagedAssistantAvatar('/api/assistant-avatars/abc123')).resolves.toBeUndefined();
  });

  it('extracts the upload id from a staging url', () => {
    expect(stagedAvatarUploadId('/api/assistant-avatars/u1')).toBe('u1');
    expect(stagedAvatarUploadId('/api/assistant-avatars/u1?v=2')).toBe('u1');
    expect(stagedAvatarUploadId('')).toBeNull();
  });
});
