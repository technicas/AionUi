/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { classifyPreviewError, previewErrorToI18nKey } from '@/renderer/utils/previewError';

const backendError = (status: number, code: string): Error => {
  const err = new Error(`Backend failed (${status})`);
  Object.assign(err, { name: 'BackendHttpError', status, code, details: undefined });
  return err;
};

describe('classifyPreviewError', () => {
  it('maps UNSUPPORTED_ENCODING to its dedicated kind and message key', () => {
    const kind = classifyPreviewError(backendError(422, 'UNSUPPORTED_ENCODING'));
    expect(kind).toBe('unsupported_encoding');
    expect(previewErrorToI18nKey(kind)).toBe('preview.errors.unsupportedEncoding');
  });

  it('keeps the existing mappings unchanged', () => {
    expect(classifyPreviewError(backendError(403, 'PATH_OUTSIDE_SANDBOX'))).toBe('sandbox');
    expect(classifyPreviewError(backendError(404, 'FILE_NOT_FOUND'))).toBe('not_found');
    expect(classifyPreviewError(backendError(504, 'TIMEOUT'))).toBe('timeout');
  });

  it('falls back to unknown for an unrecognized error code', () => {
    const kind = classifyPreviewError(backendError(500, 'SOME_NEW_CODE'));
    expect(kind).toBe('unknown');
    expect(previewErrorToI18nKey(kind)).toBe('conversation.workspace.contextMenu.previewFailed');
  });
});
