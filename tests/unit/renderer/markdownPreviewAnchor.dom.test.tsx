/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MarkdownPreview from '@/renderer/pages/conversation/Preview/components/viewers/MarkdownViewer';

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      getImageBase64: { invoke: vi.fn() },
      fetchRemoteImage: { invoke: vi.fn() },
      readContent: { invoke: vi.fn() },
    },
  },
}));

vi.mock('@/renderer/pages/conversation/Preview/context/PreviewContext', () => ({
  usePreviewContext: () => ({ openPreview: vi.fn() }),
}));

vi.mock('@/renderer/components/Markdown/CodeBlock', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => <pre>{children}</pre>,
}));

vi.mock('@/renderer/pages/conversation/Preview/components/editors/MarkdownEditor', () => ({
  __esModule: true,
  default: () => null,
}));

describe('MarkdownPreview target anchor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('scrolls to the anchor from a cross-file link after the document renders', () => {
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => undefined);

    render(
      <MarkdownPreview
        content={['<a id="bug-001"></a>', '', '### BUG-001 detail'].join(String.fromCharCode(10))}
        viewMode='preview'
        targetAnchor='bug-001'
      />
    );

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('does not scroll when no target anchor is requested', () => {
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => undefined);

    render(<MarkdownPreview content={'<a id="bug-001"></a>'} viewMode='preview' />);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('scrolls each viewer to its own anchor when two panels render the same id', () => {
    const scrolled: HTMLElement[] = [];
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement) {
      scrolled.push(this);
    });

    const first = render(
      <MarkdownPreview content={'<a id="bug-001"></a>'} viewMode='preview' targetAnchor='bug-001' />
    );
    const second = render(
      <MarkdownPreview content={'<a id="bug-001"></a>'} viewMode='preview' targetAnchor='bug-001' />
    );

    const firstAnchor = first.container.querySelector<HTMLElement>('[id]');
    const secondAnchor = second.container.querySelector<HTMLElement>('[id]');
    expect(firstAnchor).not.toBeNull();
    expect(secondAnchor).not.toBeNull();
    expect(firstAnchor).not.toBe(secondAnchor);
    expect(scrolled).toEqual([firstAnchor, secondAnchor]);
  });

  it('ignores a matching id that lives outside this viewer', () => {
    const outside = document.createElement('div');
    outside.id = 'user-content-bug-001';
    const outsideScroll = vi.fn();
    outside.scrollIntoView = outsideScroll;
    document.body.appendChild(outside);

    try {
      render(<MarkdownPreview content={'plain text without anchors'} viewMode='preview' targetAnchor='bug-001' />);
      expect(outsideScroll).not.toHaveBeenCalled();
    } finally {
      outside.remove();
    }
  });
});
