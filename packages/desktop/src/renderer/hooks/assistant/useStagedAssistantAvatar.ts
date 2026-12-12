/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
import {
  deleteStagedAssistantAvatar,
  uploadAssistantAvatar,
  type StagedAssistantAvatar,
} from '@/renderer/services/assistantAvatar';

/**
 * Owns the staging lifecycle for an assistant avatar (#4265).
 *
 * - `upload(file)` posts to the staging endpoint and sets the avatar field to the
 *   returned url, deleting the previously staged upload if the user picks again.
 * - `cancel()` removes an upload that was never saved (best-effort; the server also
 *   has a TTL).
 * - `markConsumed()` is called after a successful save — the backend has copied the
 *   bytes into managed storage, so the staging asset must not be deleted afterwards.
 *
 * 头像 staging 生命周期：上传后把 avatar 字段置为返回的 url；换图时清掉上一次未消费的
 * 上传；取消时 best-effort 删除；保存成功后标记为已消费，不能再删。
 */
export const useStagedAssistantAvatar = (setAvatar: (value: string) => void) => {
  const [uploading, setUploading] = useState(false);
  const stagedUrlRef = useRef<string | null>(null);

  const upload = useCallback(
    async (file: File): Promise<StagedAssistantAvatar> => {
      setUploading(true);
      try {
        const staged = await uploadAssistantAvatar(file);
        const previous = stagedUrlRef.current;
        stagedUrlRef.current = staged.url;
        setAvatar(staged.url);
        if (previous) void deleteStagedAssistantAvatar(previous);
        return staged;
      } finally {
        setUploading(false);
      }
    },
    [setAvatar]
  );

  const cancel = useCallback(() => {
    const staged = stagedUrlRef.current;
    stagedUrlRef.current = null;
    if (staged) void deleteStagedAssistantAvatar(staged);
  }, []);

  const markConsumed = useCallback(() => {
    stagedUrlRef.current = null;
  }, []);

  return { uploading, upload, cancel, markConsumed };
};
