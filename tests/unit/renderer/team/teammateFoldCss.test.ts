/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const cssPath = path.resolve(
  process.cwd(),
  'packages/desktop/src/renderer/pages/conversation/Messages/components/TeammateFold.module.css'
);
const cssSource = fs.readFileSync(cssPath, 'utf-8');

const cssRule = (selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = cssSource.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  return match?.[1] ?? '';
};

describe('TeammateFold.module.css (REQ-039 design v1.5 §4.15)', () => {
  it('uses semantic tokens and color-mix only (no hardcoded hex colors)', () => {
    expect(cssSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    const shell = cssRule('.tfShell');
    expect(shell).toContain('--ta-rest: color-mix(in srgb, var(--color-fill-2) 60%, transparent)');
    expect(shell).toContain('--ta-border: var(--color-border-2)');
    expect(shell).toContain('--ta-surface: var(--color-bg-1)');
    expect(shell).toContain('--ta-meta: color-mix(in srgb, var(--color-text-2) 76%, var(--color-text-3))');
    expect(shell).toContain('--tf-name: color-mix(in srgb, var(--tf-identity) 66%, var(--color-text-1))');
  });

  it('renders the collapsed bar as the v2 resting surface with 3px identity rail', () => {
    const shell = cssRule('.tfShell');
    expect(shell).toContain('background: var(--ta-rest)');
    expect(shell).toContain('border: 1px solid var(--ta-border)');
    expect(shell).toContain('border-radius: 12px');
    expect(shell).toContain('container-type: inline-size');

    const expanded = cssRule(".tfShell[data-expanded='true']");
    expect(expanded).toContain('background: var(--ta-surface)');
    expect(expanded).toContain('box-shadow');

    const toggle = cssRule('.tfToggle');
    expect(toggle).toContain("grid-template-areas: 'avatar name excerpt time chev'");
    expect(toggle).toContain('grid-template-columns: 20px max-content minmax(0, 1fr) auto 16px');
    expect(toggle).toContain('min-height: 36px');
    expect(toggle).toContain('box-shadow: inset 3px 0 0 var(--tf-rail)');
    expect(cssSource).toContain("[dir='rtl'] .tfToggle");
    expect(cssSource).toContain('inset -3px 0 0 var(--tf-rail)');
  });

  it('keeps the fold bar inside the rounded shell (BUG-166: explicit border-box)', () => {
    // The app has no global `box-sizing: border-box` reset; with content-box,
    // width:100% + 22px horizontal padding pushes the chevron ~11px past the
    // shell's right border and grows the bar height to 54px.
    expect(cssRule('.tfShell')).toContain('box-sizing: border-box');
    const toggle = cssRule('.tfToggle');
    expect(toggle).toContain('box-sizing: border-box');
    expect(toggle).toContain('width: 100%');
    expect(toggle).toContain('padding: 8px 10px 8px 12px');
    expect(cssRule('.tfBody')).toContain('box-sizing: border-box');
  });

  it('hides the excerpt and rotates the chevron when expanded; body uses hidden', () => {
    expect(cssSource).toMatch(/\.tfShell\[data-expanded='true'\]\s+\.tfExcerpt\s*\{[^}]*display:\s*none/);
    expect(cssSource).toMatch(/\.tfShell\[data-expanded='true'\]\s+\.tfChev\s*\{[^}]*rotate\(90deg\)/);
    expect(cssSource).toMatch(/\[dir='rtl'\]\s+\.tfShell\[data-expanded='true'\]\s+\.tfChev\s*\{[^}]*rotate\(-90deg\)/);
    const body = cssRule('.tfBody');
    expect(body).toContain('padding: 10px 14px 12px 40px');
    expect(cssSource).toMatch(/\.tfBody\[hidden\]\s*\{[^}]*display:\s*none/);
    expect(cssSource).toContain('unicode-bidi: plaintext');
  });

  it('keeps names/choices single-line with ellipsis and supports the narrow container query', () => {
    expect(cssRule('.tfName')).toContain('max-width: 144px');
    expect(cssRule('.tfName')).toContain('text-overflow: ellipsis');
    expect(cssRule('.tfExcerpt')).toContain('text-overflow: ellipsis');
    expect(cssRule('.tfExcerpt')).toContain('white-space: nowrap');
    expect(cssSource).toContain('@container (max-width: 430px)');
    expect(cssSource).toMatch(/\.tfName\s*\{[^}]*max-width:\s*96px/);
    expect(cssSource).toMatch(/\.tfTime\s*\{[^}]*display:\s*none/);
    expect(cssSource).not.toMatch(/\b(?:margin|padding)-(?:left|right)\s*:/);
  });

  it('defines bulk toolbar and reduced-motion rules', () => {
    const bulkBtn = cssRule('.tfBulkBtn');
    expect(bulkBtn).toContain('height: 24px');
    expect(bulkBtn).toContain('border-radius: 6px');
    expect(cssSource).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.tfChev/);
    expect(cssRule('.tfLegacyName')).toContain('color-mix(in srgb, var(--tf-identity');
  });
});
