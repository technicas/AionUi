/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Design invariants for the REQ-047 Phase 2 file-change card: semantic tokens
 * only (no hardcoded colors), logical properties, container query and
 * reduced-motion support, and LTR isolation for paths.
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const messagesDir = path.resolve(__dirname, '../../../packages/desktop/src/renderer/pages/conversation/Messages');
const css = fs.readFileSync(path.join(messagesDir, 'FileChangeCard.module.css'), 'utf8');
const tsx = fs.readFileSync(path.join(messagesDir, 'FileChangeCard.tsx'), 'utf8');

describe('FileChangeCard design invariants', () => {
  it('uses semantic color tokens only (no hardcoded hex or numeric rgb colors)', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/rgba?\(\s*\d/);
    expect(tsx).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(tsx).not.toMatch(/rgba?\(\s*\d/);
  });

  it('uses logical properties, container query and reduced-motion guard', () => {
    expect(css).toContain('@container (max-width: 420px)');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toMatch(/padding-block|margin-block|border-block/);
    expect(css).not.toMatch(/(^|\s)(left|right|margin-left|margin-right|padding-left|padding-right)\s*:/);
  });

  it('isolates paths and move arrows as LTR', () => {
    expect(tsx).toContain("dir='ltr'");
    expect(tsx).toContain('<bdi');
  });

  it('reuses the shared permission panel shell and exposes a11y hooks', () => {
    expect(tsx).toContain("from './components/MessagePermission/PermissionRequestPanel.module.css'");
    expect(tsx).toContain("role='region'");
    expect(tsx).toContain('aria-expanded');
    expect(tsx).toContain('aria-controls');
    expect(tsx).toContain("role='alert'");
    expect(tsx).toContain('aria-hidden');
  });
});
