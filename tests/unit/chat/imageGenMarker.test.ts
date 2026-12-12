/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { appendGeneratedImageMarker } from '@/common/chat/imageGenCore';

describe('appendGeneratedImageMarker (#4268)', () => {
  it('appends the file marker block with the absolute path', () => {
    expect(appendGeneratedImageMarker('Done.', '/workspace/demo/cat.png')).toBe(
      'Done.\n\n[[AION_FILES]]\n/workspace/demo/cat.png'
    );
  });

  it('leaves text untouched when no image was saved', () => {
    expect(appendGeneratedImageMarker('No image produced.')).toBe('No image produced.');
  });
});
