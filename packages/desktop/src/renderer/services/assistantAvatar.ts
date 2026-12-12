/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { BackendHttpError, getBaseUrl } from '@/common/adapter/httpBridge';
import { refreshSession } from '@/common/adapter/sessionRefresh';

/** Staging asset returned by `POST /api/assistant-avatars`. */
export type StagedAssistantAvatar = {
  upload_id: string;
  url: string;
  expires_at: number;
};

type ApiEnvelope<T> = { success?: boolean; data?: T; message?: string; error?: string; code?: string };

const readEnvelope = async (response: Response): Promise<{ body: unknown; data?: StagedAssistantAvatar }> => {
  const text = await response.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    // keep raw text
  }
  const envelope = (body ?? {}) as ApiEnvelope<StagedAssistantAvatar>;
  return { body, data: envelope.data };
};

/**
 * Upload avatar bytes to the staging endpoint (#4265).
 *
 * Multipart keeps the request body at raw size (no base64 inflation) and lets the
 * backend sniff magic bytes. A 401 gets one silent session refresh and replay, the
 * same WebUI behaviour as `httpRequest`.
 *
 * 用 multipart 上传原始字节（不走 base64），后端可按 magic bytes 校验；401 时刷新会话
 * 后重放一次，与 `httpRequest` 的 WebUI 行为一致。
 */
export async function uploadAssistantAvatar(file: File): Promise<StagedAssistantAvatar> {
  const send = () => {
    const form = new FormData();
    form.append('file', file);
    return fetch(`${getBaseUrl()}/api/assistant-avatars`, {
      method: 'POST',
      body: form,
      credentials: 'same-origin',
    });
  };

  let response = await send();
  if (response.status === 401 && (await refreshSession())) {
    response = await send();
  }

  const { body, data } = await readEnvelope(response);
  if (!response.ok) {
    throw new BackendHttpError({ method: 'POST', path: '/api/assistant-avatars', status: response.status, body });
  }
  if (!data?.url || !data.upload_id) {
    throw new Error('Avatar upload response is missing url/upload_id');
  }
  return data;
}

/** Extract the staging id from `/api/assistant-avatars/{id}` (or accept a bare id). */
export const stagedAvatarUploadId = (stagedUrl: string): string | null => {
  const value = stagedUrl.trim();
  if (!value) return null;
  const tail = value.split(/[?#]/)[0].split('/').pop();
  return tail ? tail : null;
};

/**
 * Best-effort removal of an unused staging asset. Called when the user cancels the
 * editor after uploading, or replaces the pick before saving. Failures are ignored:
 * the asset also expires server-side, so this is only an optimisation.
 *
 * 取消/换图时尽力清理未消费的 staging 资源；失败可忽略——服务端还有 TTL 兜底。
 */
export async function deleteStagedAssistantAvatar(stagedUrl: string): Promise<void> {
  const uploadId = stagedAvatarUploadId(stagedUrl);
  if (!uploadId) return;
  try {
    await fetch(`${getBaseUrl()}/api/assistant-avatars/${encodeURIComponent(uploadId)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
  } catch {
    // best-effort only
  }
}
