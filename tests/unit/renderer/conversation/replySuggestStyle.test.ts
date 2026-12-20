/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CSS contract for the reply-suggestion hint.
 *
 * jsdom cannot evaluate the cascade for external stylesheets (custom properties,
 * pseudo-element colours, inherited font metrics), so these tests pin the
 * declarations that regressed instead of computed values.
 *
 * The hint now declares all four text metrics itself (family stack shared with
 * `html, body` in arco-override.css:86-114, 14px, 400, 20px). The cascade
 * outcome (resolved family/weight on both elements) still cannot be asserted in
 * jsdom — that remains an out-of-package visual check. What is asserted here is
 * declaration parity, so a one-sided drift (e.g. changing only one class)
 * fails fast.
 */
const read = (relPath: string) => readFileSync(path.resolve(process.cwd(), relPath), 'utf8');

const css = read('packages/desktop/src/renderer/components/chat/SendBox/sendbox.css');
const placeholderTsx = read('packages/desktop/src/renderer/components/chat/SendBox/ReplySuggestPlaceholder.tsx');
const sendBoxTsx = read('packages/desktop/src/renderer/components/chat/SendBox/index.tsx');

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
    // BUG-171: hint and placeholders share the disabled-text token so light,
    // dark and custom themes stay in sync (no literal hex).
    expect(hint).toContain('color: var(--text-disabled)');
    expect(hint).not.toMatch(/color:\s*#[0-9a-fA-F]{3,8}/);
    // The regression was an undefined custom property falling back to
    // inherited black; comments may mention it, a declaration may not.
    expect(hint).not.toContain('color: var(--text-tertiary)');
  });

  it('keeps the placeholder rules on the same token grey', () => {
    const greyPlaceholderRules = css.match(/::placeholder[^{]*\{[^}]*color:\s*var\(--text-disabled\)[^}]*\}/g) ?? [];
    expect(greyPlaceholderRules.length).toBeGreaterThanOrEqual(2);
  });
});

describe('reply suggestion text metrics parity', () => {
  it('declares 14px/20px on the hint rule', () => {
    const hint = ruleBody('.sendbox-reply-suggest {');
    expect(hint).toContain('font-size: 14px');
    expect(hint).toContain('line-height: 20px');
  });

  it('keeps the hint and textarea on the same size/line-height classes', () => {
    // Hint element: `sendbox-reply-suggest text-14px`; the CSS rule pins 20px.
    expect(placeholderTsx).toContain("className='sendbox-reply-suggest text-14px'");
    // Textarea: `lh-[20px] ... text-14px` (its line-height utility).
    expect(sendBoxTsx).toContain('lh-[20px]');
    expect(sendBoxTsx).toContain('text-14px');
  });
});
