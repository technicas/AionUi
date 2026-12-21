/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared preview launch callbacks for file-change surfaces. Extracted from
 * `MessageFileChanges.tsx` so the legacy panel and the REQ-047 Phase 2
 * `FileChangeCard` open the file / diff preview with identical parameters.
 */

import { usePreviewLauncher } from '@/renderer/hooks/file/usePreviewLauncher';
import { extractContentFromDiff } from '@/renderer/utils/file/diffUtils';
import { getFileTypeInfo } from '@/renderer/utils/file/fileType';
import { useCallback } from 'react';

export type FileChangePreviewTarget = {
  /** Workspace-relative (or pre-resolved) path used to locate the file. */
  relativePath?: string;
  /** Fallback absolute path when the relative path cannot be resolved. */
  originalPath?: string;
  file_name: string;
  /** Unified diff text; omit when the row has no diff. */
  diff?: string;
};

export const useFileChangePreview = () => {
  const { launchPreview } = usePreviewLauncher();

  const openFile = useCallback(
    ({ relativePath, originalPath, file_name, diff }: FileChangePreviewTarget) => {
      const { contentType, editable, language } = getFileTypeInfo(file_name);
      void launchPreview({
        relativePath,
        originalPath,
        file_name,
        contentType,
        editable,
        language,
        fallbackContent: editable && diff !== undefined ? extractContentFromDiff(diff) : undefined,
        diffContent: diff,
      });
    },
    [launchPreview]
  );

  const openDiff = useCallback(
    ({ file_name, diff }: FileChangePreviewTarget) => {
      void launchPreview({
        file_name,
        contentType: 'diff',
        editable: false,
        language: 'diff',
        diffContent: diff,
      });
    },
    [launchPreview]
  );

  return { openFile, openDiff };
};
