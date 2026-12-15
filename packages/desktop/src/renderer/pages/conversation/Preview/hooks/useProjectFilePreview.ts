/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { projectFileRef } from '@/common/types/chatFile';
import type { LocalFileLinkReference } from '@/renderer/components/Markdown/markdownUtils';
import { usePreviewContext } from '@/renderer/pages/conversation/Preview/context/PreviewContext';
import { getFileTypeInfo } from '@/renderer/utils/file/fileType';
import { resolvePreviewPayload } from '@/renderer/utils/file/previewPayload';
import { classifyPreviewError, previewErrorToI18nKey } from '@/renderer/utils/previewError';
import { Message } from '@arco-design/web-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

const getFileName = (relativePath: string): string => {
  const normalized = relativePath.replace(/\\/g, '/');
  return normalized.split('/').pop() || relativePath;
};

const getLanguage = (fileName: string): string => {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex + 1).toLowerCase() : '';
};

/**
 * Open a file by its project identity (`pe_id` + `relative_path`) — the only
 * identity an explorer-opened document has; the renderer never receives an
 * absolute path for it.
 *
 * This is the same pipeline the Explorer uses (`projectFileRef` →
 * `resolvePreviewPayload` → `openPreview`), extracted so Markdown links inside a
 * project document can open a sibling project document without inventing a
 * path-based route. Content I/O stays on `pe_id` + `relative_path`.
 */
export const useProjectFilePreview = () => {
  const { openPreview } = usePreviewContext();
  const { t } = useTranslation();

  return useCallback(
    async (pe_id: string, relative_path: string, reference?: LocalFileLinkReference) => {
      const fileName = getFileName(relative_path);
      const { contentType, editable } = getFileTypeInfo(fileName);
      const fileRef = projectFileRef(pe_id, relative_path);
      const baseMetadata = {
        title: fileName,
        file_name: fileName,
        fileRef,
        language: getLanguage(fileName),
        targetLine: reference?.line,
        targetColumn: reference?.column,
        targetAnchor: reference?.anchor,
      };

      try {
        const payload = await resolvePreviewPayload(fileRef, contentType);
        openPreview(
          payload.content,
          contentType,
          {
            ...baseMetadata,
            editable: payload.oversized ? false : editable,
            oversized: payload.oversized,
            sizeBytes: payload.sizeBytes,
            thresholdBytes: payload.thresholdBytes,
            lastModified: payload.lastModified,
            encoding: payload.encoding,
            bom: payload.bom,
          },
          // Links open a new tab; the source document stays where it was.
          { replace: false }
        );
      } catch (error) {
        if (classifyPreviewError(error) === 'unsupported_encoding') {
          Message.error(t(previewErrorToI18nKey('unsupported_encoding')));
          return;
        }
        openPreview(
          '',
          contentType,
          {
            ...baseMetadata,
            editable: false,
            missingFile: true,
          },
          { replace: false }
        );
      }
    },
    [openPreview, t]
  );
};
