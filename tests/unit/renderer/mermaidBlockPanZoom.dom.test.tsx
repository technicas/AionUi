/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

const renderMock = vi.hoisted(() => vi.fn());

vi.mock('mermaid', () => ({
  default: { initialize: vi.fn(), render: renderMock },
}));

vi.mock('@/renderer/pages/conversation/Preview', () => ({
  usePreviewContext: () => ({ openPreview: vi.fn() }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('react-syntax-highlighter', () => ({
  default: ({ children }: { children?: React.ReactNode }) => <pre data-testid='mermaid-source'>{children}</pre>,
}));
vi.mock('react-syntax-highlighter/dist/esm/styles/hljs', () => ({ vs: {}, vs2015: {} }));

vi.mock('@arco-design/web-react', () => ({
  Message: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/renderer/utils/ui/clipboard', () => ({
  copyText: vi.fn().mockResolvedValue(undefined),
}));

// icon-park icons render as clickable spans that forward data-testid/title/onClick.
const makeIcon = vi.hoisted(
  () =>
    (name: string) =>
    ({
      ['data-testid']: testId,
      title,
      onClick,
    }: {
      ['data-testid']?: string;
      title?: string;
      onClick?: () => void;
    }) => <span data-icon={name} data-testid={testId} title={title} onClick={onClick} />
);

vi.mock('@icon-park/react', () => ({
  Copy: makeIcon('copy'),
  PreviewOpen: makeIcon('preview-open'),
  ZoomIn: makeIcon('zoom-in'),
  ZoomOut: makeIcon('zoom-out'),
  Refresh: makeIcon('refresh'),
  Close: makeIcon('close'),
}));

import MermaidBlock, { shouldCloseZoomOverlayOnSvgChange } from '@/renderer/components/Markdown/MermaidBlock';

// jsdom lacks the pointer capture API used by the drag handlers.
beforeAll(() => {
  Object.defineProperty(Element.prototype, 'setPointerCapture', {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(Element.prototype, 'hasPointerCapture', {
    value: vi.fn(() => false),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(Element.prototype, 'releasePointerCapture', {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
});

describe('MermaidBlock pan/zoom', () => {
  beforeEach(() => {
    renderMock.mockReset().mockResolvedValue({ svg: '<svg width="120" height="80"></svg>' });
    document.documentElement.setAttribute('data-theme', 'light');
  });

  it('renders a static diagram without zoom controls by default', async () => {
    render(<MermaidBlock code={'graph TD; A-->B'} />);
    const diagram = await screen.findByTestId('mermaid-diagram');
    // Default path scrolls natively and exposes no zoom controls.
    expect(diagram.style.overflowX).toBe('auto');
    expect(screen.queryByTestId('mermaid-zoom-in')).toBeNull();
    expect(screen.queryByTestId('mermaid-zoom-reset')).toBeNull();
  });

  it('shows zoom controls and applies/resets scale when enablePanZoom is set', async () => {
    render(<MermaidBlock code={'graph TD; A-->B'} enablePanZoom />);
    const diagram = await screen.findByTestId('mermaid-diagram');
    // Pan viewport clips (hidden overflow) instead of native scroll.
    expect(diagram.style.overflow).toBe('hidden');

    const inner = diagram.firstElementChild as HTMLElement;
    expect(inner.style.transform).toContain('scale(1)');

    fireEvent.click(screen.getByTestId('mermaid-zoom-in'));
    expect(inner.style.transform).toContain('scale(1.25)');

    fireEvent.click(screen.getByTestId('mermaid-zoom-out'));
    expect(inner.style.transform).toContain('scale(1)');

    fireEvent.click(screen.getByTestId('mermaid-zoom-in'));
    fireEvent.click(screen.getByTestId('mermaid-zoom-reset'));
    expect(inner.style.transform).toContain('translate(0px, 0px) scale(1)');
  });

  it('caps narrow diagrams at their natural width so they render 1:1', async () => {
    renderMock.mockResolvedValue({ svg: '<svg viewBox="0 0 100 200" width="100%"></svg>' });
    render(<MermaidBlock code={'graph TD; A-->B'} />);
    const diagram = await screen.findByTestId('mermaid-diagram');
    expect(diagram.querySelector('svg')?.getAttribute('style')).toContain('max-width: min(100%, 100px)');
  });

  it('caps wide diagrams at the container width', async () => {
    renderMock.mockResolvedValue({ svg: '<svg viewBox="0 0 2000 100" width="100%"></svg>' });
    render(<MermaidBlock code={'graph TD; A-->B'} />);
    const diagram = await screen.findByTestId('mermaid-diagram');
    expect(diagram.querySelector('svg')?.getAttribute('style')).toContain('max-width: min(100%, 2000px)');
  });

  it('opens the zoom overlay when the static diagram is clicked', async () => {
    render(<MermaidBlock code={'graph TD; A-->B'} />);
    const diagram = await screen.findByTestId('mermaid-diagram');
    fireEvent.click(diagram);
    expect(screen.getByTestId('diagram-zoom-overlay')).toBeInTheDocument();
  });

  it('opens the zoom overlay on click without panning when drag-to-pan is enabled', async () => {
    render(<MermaidBlock code={'graph TD; A-->B'} enablePanZoom />);
    const diagram = await screen.findByTestId('mermaid-diagram');

    fireEvent.pointerDown(diagram, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(diagram, { pointerId: 1, clientX: 12, clientY: 11 });
    fireEvent.pointerUp(diagram, { pointerId: 1 });

    const inner = diagram.firstElementChild as HTMLElement;
    expect(inner.style.transform).toContain('translate(0px, 0px) scale(1)');
    expect(screen.getByTestId('diagram-zoom-overlay')).toBeInTheDocument();
  });

  it('pans instead of opening the overlay when the pointer drags past the threshold', async () => {
    render(<MermaidBlock code={'graph TD; A-->B'} enablePanZoom />);
    const diagram = await screen.findByTestId('mermaid-diagram');

    fireEvent.pointerDown(diagram, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(diagram, { pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerUp(diagram, { pointerId: 1 });

    const inner = diagram.firstElementChild as HTMLElement;
    expect(inner.style.transform).toContain('translate(50px, 30px)');
    expect(screen.queryByTestId('mermaid-zoom-overlay')).toBeNull();
  });

  it('only closes the zoom overlay when a rendered diagram is replaced or cleared (BUG-221)', () => {
    // First arrival (null -> svg) must not undo a click that landed before the [svg] effect ran.
    expect(shouldCloseZoomOverlayOnSvgChange(null, '<svg/>')).toBe(false);
    expect(shouldCloseZoomOverlayOnSvgChange(null, null)).toBe(false);
    expect(shouldCloseZoomOverlayOnSvgChange('<svg/>', '<svg/>')).toBe(false);
    // A replaced or cleared diagram still closes the overlay (previous behaviour for re-renders).
    expect(shouldCloseZoomOverlayOnSvgChange('<svg/>', '<svg id="second"/>')).toBe(true);
    expect(shouldCloseZoomOverlayOnSvgChange('<svg/>', null)).toBe(true);
  });

  it('closes the overlay when the diagram is replaced and lets the new diagram reopen it (BUG-221)', async () => {
    const view = render(<MermaidBlock code={'graph TD; A-->B'} />);
    const firstDiagram = await screen.findByTestId('mermaid-diagram');
    fireEvent.click(firstDiagram);
    expect(screen.getByTestId('diagram-zoom-overlay')).toBeInTheDocument();

    renderMock.mockResolvedValueOnce({ svg: '<svg width="10" height="10"></svg>' });
    view.rerender(<MermaidBlock code={'graph TD; B-->C'} />);

    await waitFor(() => expect(screen.queryByTestId('diagram-zoom-overlay')).toBeNull(), { timeout: 2000 });
    await waitFor(
      () => expect(screen.getByTestId('mermaid-diagram').querySelector('svg')?.getAttribute('width')).toBe('10'),
      { timeout: 2000 }
    );
    fireEvent.click(screen.getByTestId('mermaid-diagram'));
    expect(screen.getByTestId('diagram-zoom-overlay')).toBeInTheDocument();
  });

  it('closes the overlay when the diagram is cleared (BUG-221)', async () => {
    const view = render(<MermaidBlock code={'graph TD; A-->B'} />);
    const diagram = await screen.findByTestId('mermaid-diagram');
    fireEvent.click(diagram);
    expect(screen.getByTestId('diagram-zoom-overlay')).toBeInTheDocument();

    view.rerender(<MermaidBlock code={''} />);

    await waitFor(() => expect(screen.queryByTestId('diagram-zoom-overlay')).toBeNull(), { timeout: 2000 });
  });

  it('keeps the overlay open when the click lands before the first [svg] effect flushes (BUG-221)', async () => {
    const actEnv = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const previousActEnv = actEnv.IS_REACT_ACT_ENVIRONMENT;
    let resolveRender!: (value: { svg: string }) => void;
    renderMock.mockReset().mockReturnValueOnce(
      new Promise<{ svg: string }>((resolve) => {
        resolveRender = resolve;
      })
    );
    try {
      render(<MermaidBlock code={'graph TD; A-->B'} />);
      await waitFor(() => expect(renderMock).toHaveBeenCalledTimes(1), { timeout: 2000 });
      // Drive React outside `act` from here so the passive [svg] effect is scheduled, not flushed.
      actEnv.IS_REACT_ACT_ENVIRONMENT = false;
      const clicked = await new Promise<boolean>((resolveClick) => {
        const observer = new MutationObserver(() => {
          const diagram = document.querySelector('[data-testid="mermaid-diagram"]');
          if (diagram) {
            observer.disconnect();
            diagram.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            resolveClick(true);
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        resolveRender({ svg: '<svg width="120" height="80"></svg>' });
      });
      expect(clicked).toBe(true);
      // Let the scheduled passive effects flush before asserting.
      await new Promise((resolve) => setTimeout(resolve, 30));
      expect(screen.getByTestId('diagram-zoom-overlay')).toBeInTheDocument();
    } finally {
      actEnv.IS_REACT_ACT_ENVIRONMENT = previousActEnv;
    }
  });
});
