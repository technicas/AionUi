/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  consumePostRenameLoginHint,
  resetPostRenameLoginHintForTest,
  setPostRenameLoginHint,
} from '@/renderer/utils/webui/postRenameLoginHint';

describe('postRenameLoginHint', () => {
  beforeEach(() => {
    resetPostRenameLoginHintForTest();
  });

  it('returns the hint once and then null', () => {
    setPostRenameLoginHint('admin2');
    expect(consumePostRenameLoginHint()).toBe('admin2');
    expect(consumePostRenameLoginHint()).toBeNull();
  });

  it('trims the username and clears on null/blank', () => {
    setPostRenameLoginHint('  admin2  ');
    expect(consumePostRenameLoginHint()).toBe('admin2');
    setPostRenameLoginHint('admin2');
    setPostRenameLoginHint(null);
    expect(consumePostRenameLoginHint()).toBeNull();
    setPostRenameLoginHint('admin2');
    setPostRenameLoginHint('   ');
    expect(consumePostRenameLoginHint()).toBeNull();
  });

  it('resetForTest clears a pending hint', () => {
    setPostRenameLoginHint('admin2');
    resetPostRenameLoginHintForTest();
    expect(consumePostRenameLoginHint()).toBeNull();
  });
});
