/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CSS colour contract for the reply-suggestion hint.
 *
 * Layout/colour cannot be asserted in jsdom (no cascade for variables, no
 * computed colours for external stylesheets), so this reads the stylesheet and
 * pins the two facts that regressed: the hint must use the composer's
 * placeholder grey, and must not reference an undefined custom property (which
 * silently falls back to the inherited primary text colour).
 */
const css = readFileSync(
  path.resolve(process.cwd(), 'packages/desktop/src/renderer/components/chat/SendBox/sendbox.css'),
  'utf8'
);

const ruleBody = (selector: string): string => {
  const start = css.indexOf(selector);
  expect(start, `${selector} must exist`).toBeGreaterThanOrEqual(0);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
};

describe('reply suggestion colour', () => {
  it('uses the same grey as the composer placeholder', () => {
    const hint = ruleBody('.sendbox-reply-suggest {');
    expect(hint).toContain('color: #a1a2aa');
    // The regression was an undefined custom property falling back to inherited
    // black; comments may mention it, a declaration may not.
    expect(hint).not.toContain('color: var(--text-tertiary)');
  });

  it('declares the same text metrics as the composer textarea', () => {
    const hint = ruleBody('.sendbox-reply-suggest {');
    // Measured against the dark-theme textarea: 14px / 20px / 400 / system stack.
    expect(hint).toContain('font-size: 14px');
    expect(hint).toContain('font-weight: 400');
    expect(hint).toContain('line-height: 20px');
    expect(hint).toContain('--app-font-family');
  });

  it('keeps the placeholder rules on the same literal grey', () => {
    const greyPlaceholderRules = css.match(/::placeholder[^{]*\{[^}]*color:\s*#a1a2aa[^}]*\}/g) ?? [];
    expect(greyPlaceholderRules.length).toBeGreaterThanOrEqual(2);
  });
});
