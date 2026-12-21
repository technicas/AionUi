/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  consumePostAuthLoginNotice,
  consumePostRenameLoginHint,
  resetPostRenameLoginHintForTest,
  setPostAuthLoginNotice,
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

  it('queues a password relogin notice without prefilling a username', () => {
    setPostAuthLoginNotice('password');
    expect(consumePostRenameLoginHint()).toBeNull();
    expect(consumePostAuthLoginNotice()).toBe('password');
    expect(consumePostAuthLoginNotice()).toBeNull();
  });

  it('rename hint implies the rename notice and clears any password notice', () => {
    setPostAuthLoginNotice('password');
    setPostRenameLoginHint('admin2');
    expect(consumePostRenameLoginHint()).toBe('admin2');
    expect(consumePostAuthLoginNotice()).toBeNull();
  });

  it('setting a password notice clears a pending username hint', () => {
    setPostRenameLoginHint('admin2');
    setPostAuthLoginNotice('password');
    expect(consumePostRenameLoginHint()).toBeNull();
    expect(consumePostAuthLoginNotice()).toBe('password');
  });
});
