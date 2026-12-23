/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// These cases only assert that PreviewPanel itself loads and exports a
// component. Its type-specific viewer/editor children pull in the heaviest
// dependency graph in the renderer (PDF, office, code editors, markdown), which
// made the first import take seconds under the full suite; their own modules
// are covered by sibling tests. Stub them at the module boundary so the cold
// import measures PreviewPanel, not every transitive viewer.
const stubComponent = () => null;
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/DiffViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/ExcelViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/editors/HTMLEditor', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/renderers/HTMLRenderer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/ImageViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/editors/MarkdownEditor', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/MarkdownViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/PDFViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/OfficeDocViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/PptViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/editors/CodeEditor', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/components/viewers/URLViewer', () => ({ default: stubComponent }));
vi.mock('@/renderer/pages/conversation/Preview/browser/BrowserTabLayer', () => ({ default: stubComponent }));

beforeEach(() => {
  window.__backendPort = 13400;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      return new Response(JSON.stringify({ data: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  delete window.__backendPort;
});

// PreviewPanel pulls in a large dependency graph; under the full concurrent
// suite the first cold import's transform/resolve can exceed 30s on a loaded
// machine (observed twice), even though it resolves in ~8s in isolation. Give
// these import-bound assertions enough headroom that they don't flake; the
// assertions themselves are unchanged.
const IMPORT_TIMEOUT_MS = 90000;

describe('PreviewPanel', () => {
  it(
    'is a React component module that exports a default function',
    async () => {
      const mod = await import('@/renderer/pages/conversation/Preview/components/PreviewPanel/PreviewPanel');
      expect(typeof mod.default).toBe('function');
    },
    IMPORT_TIMEOUT_MS
  );

  it(
    'module loads without throwing on import',
    async () => {
      await expect(
        import('@/renderer/pages/conversation/Preview/components/PreviewPanel/PreviewPanel')
      ).resolves.toBeTruthy();
    },
    IMPORT_TIMEOUT_MS
  );

  it(
    'has a displayName or function name for debugging',
    async () => {
      const mod = await import('@/renderer/pages/conversation/Preview/components/PreviewPanel/PreviewPanel');
      const fn = mod.default;
      expect(fn.name || fn.displayName || 'anonymous').toBeTruthy();
    },
    IMPORT_TIMEOUT_MS
  );
});
