/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 回归测试（上游 #4277）：图片附件缩略图曾用 `object-cover` 铺满 60×60，宽图/高图被裁切。
 * 缩略图必须保持原始比例（`object-contain`），容器仍是 60×60 且带背景，避免加载前后跳动；
 * 非图片附件走文件卡片分支，不受影响。
 *
 * Regression for upstream #4277: the 60×60 image thumbnail used `object-cover`, cropping wide
 * and tall images. It must preserve the source aspect ratio (`object-contain`) inside the same
 * 60×60 frame with a background so the box does not jump; the non-image card is unaffected.
 */

import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fsMocks = vi.hoisted(() => ({
  getFileMetadata: vi.fn(),
  getImageBase64: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      getFileMetadata: { invoke: fsMocks.getFileMetadata },
      getImageBase64: { invoke: fsMocks.getImageBase64 },
    },
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

import FilePreview from '@/renderer/components/media/FilePreview';
import { rememberUploadedFileMetadata } from '@/renderer/services/FileService';

const DATA_URL = 'data:image/png;base64,AAAA';

/**
 * 可控的 IntersectionObserver 替身：默认在 observe 后异步回调「已可见」，需要验证懒加载
 * 时把 `autoVisible` 置 false，再手动触发。
 *
 * Controllable IntersectionObserver: visible by default (async), or manual when the lazy
 * tests need to keep the chip out of view first.
 */
class MockIntersectionObserver {
  static autoVisible = true;
  static instances: MockIntersectionObserver[] = [];
  readonly callback: IntersectionObserverCallback;
  readonly elements: Element[] = [];
  disconnected = false;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe(element: Element) {
    this.elements.push(element);
    if (MockIntersectionObserver.autoVisible) {
      setTimeout(() => {
        if (!this.disconnected) this.trigger(true);
      }, 0);
    }
  }

  unobserve() {}

  disconnect() {
    this.disconnected = true;
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  trigger(isIntersecting: boolean) {
    this.callback(
      this.elements.map((target) => ({ isIntersecting, target }) as IntersectionObserverEntry),
      this as unknown as IntersectionObserver
    );
  }
}

const makeAllVisible = () => {
  act(() => {
    for (const observer of MockIntersectionObserver.instances) {
      if (!observer.disconnected) observer.trigger(true);
    }
  });
};

const flushTimers = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

describe('FilePreview — image thumbnail keeps aspect ratio (#4277)', () => {
  beforeEach(() => {
    MockIntersectionObserver.autoVisible = true;
    MockIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
    fsMocks.getFileMetadata.mockReset().mockResolvedValue({ size: 2048 });
    fsMocks.getImageBase64.mockReset().mockResolvedValue(DATA_URL);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('configures object-contain on the inner img, never object-cover', async () => {
    render(<FilePreview path='/tmp/wide-screenshot.png' onRemove={vi.fn()} />);

    const img = await screen.findByAltText('wide-screenshot.png');
    await waitFor(() => expect(img.getAttribute('src')).toBe(DATA_URL));

    /**
     * Arco 的 Image 不把 className 转给内层 <img>（内层固定 `arco-image-img`），所以
     * object-fit 通过 wrapper 上的 UnoCSS 任意变体 `[&_img]:object-contain` 命中内层。
     * 这里断言两件事：内层 img 确实存在（选择器有目标），且 wrapper 带 contain 变体、
     * 全树没有任何 object-cover（回归 #4277 时这里会变回 cover）。
     *
     * Arco's Image does not forward className to the inner <img> (always `arco-image-img`),
     * so object-fit is applied through the wrapper's UnoCSS arbitrary variant. Assert the
     * inner img exists (the selector has a target), the wrapper carries contain, and no
     * element carries object-cover — reverting #4277 flips the latter.
     */
    expect(img.className).toContain('arco-image-img');

    const wrapper = img.closest('.arco-image');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.className).toContain('[&_img]:object-contain');
    expect(wrapper?.className).not.toContain('object-cover');
    expect(document.querySelector('[class*="object-cover"]')).toBeNull();
  });

  it('keeps the 60×60 frame and gives it a background so contain letterboxing does not jump', async () => {
    const { container } = render(<FilePreview path='/tmp/tall.png' onRemove={vi.fn()} />);
    const img = await screen.findByAltText('tall.png');

    expect(img.getAttribute('width')).toBe('60');
    expect(img.getAttribute('height')).toBe('60');

    const frame = container.querySelector('.rd-8px.overflow-hidden');
    expect(frame).not.toBeNull();
    // 用 classList 精确匹配：`bg-3` 是有效 utility（`bg-bg-3` 在本仓 UnoCSS 配置下不产 CSS）。
    // Exact classList match: `bg-3` is the real utility (`bg-bg-3` emits no CSS in this config).
    expect(frame?.classList.contains('bg-3')).toBe(true);
    // 圆角/边框仍在裁切容器上，contain 的留边不会破形。
    // Radius and border stay on the clipping frame, so contain letterboxing cannot break it.
    expect(frame?.className).toContain('rd-8px');
    expect(frame?.className).toContain('border-1');
  });

  it('shows the same 60×60 placeholder while the image is unavailable', async () => {
    fsMocks.getImageBase64.mockResolvedValue('');

    const { container } = render(<FilePreview path='/tmp/loading.png' onRemove={vi.fn()} />);
    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalled());

    const placeholder = container.querySelector('.w-60px.h-60px');
    expect(placeholder).not.toBeNull();
  });

  it('leaves the non-image file card unchanged', async () => {
    const { container } = render(<FilePreview path='/tmp/report.pdf' onRemove={vi.fn()} />);

    expect(await screen.findByText('report.pdf')).toBeTruthy();
    expect(container.querySelector('.h-60px.flex.items-center')).not.toBeNull();
    expect(fsMocks.getImageBase64).not.toHaveBeenCalled();
  });

  /**
   * 上游 #4264：每个附件 chip 挂载都请求 `/api/fs/metadata`。调用方已知大小时不应再请求；
   * 本会话刚上传过的路径走 FileService 缓存，同样跳过。
   *
   * Upstream #4264: every chip mount requested `/api/fs/metadata`. A caller-provided size
   * must skip it, and a path uploaded earlier this session comes from the FileService cache.
   */
  it('skips the metadata request when the caller provides size', async () => {
    render(<FilePreview path='/tmp/sized.pdf' onRemove={vi.fn()} size={2048} />);

    expect(await screen.findByText('sized.pdf')).toBeTruthy();
    await waitFor(() => expect(fsMocks.getFileMetadata).not.toHaveBeenCalled());
  });

  it('skips the metadata request for a path uploaded earlier in this session', async () => {
    rememberUploadedFileMetadata({
      name: 'cached.pdf',
      path: '/tmp/cached.pdf',
      size: 4096,
      type: 'application/pdf',
      lastModified: 0,
    });

    render(<FilePreview path='/tmp/cached.pdf' onRemove={vi.fn()} />);

    expect(await screen.findByText('cached.pdf')).toBeTruthy();
    await waitFor(() => expect(fsMocks.getFileMetadata).not.toHaveBeenCalled());
  });

  it('still requests metadata when neither size nor cache is available', async () => {
    render(<FilePreview path='/tmp/unknown.pdf' onRemove={vi.fn()} />);

    await waitFor(() => expect(fsMocks.getFileMetadata).toHaveBeenCalledWith({ path: '/tmp/unknown.pdf' }));
  });
});

/**
 * 上游 #4264 第二项：图片缩略图懒加载 + 同时最多 3 个 base64 请求。
 *
 * Upstream #4264 part 2: thumbnails only request once near the viewport, at most three
 * base64 requests in flight, and nothing is requested after unmount.
 */
describe('FilePreview — lazy image loading with a concurrency cap (#4264)', () => {
  beforeEach(() => {
    MockIntersectionObserver.autoVisible = true;
    MockIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
    fsMocks.getFileMetadata.mockReset().mockResolvedValue({ size: 2048 });
    fsMocks.getImageBase64.mockReset().mockResolvedValue(DATA_URL);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not request the image while the chip is out of view', async () => {
    MockIntersectionObserver.autoVisible = false;
    render(<FilePreview path='/tmp/off-screen.png' onRemove={vi.fn()} />);

    await flushTimers();
    expect(fsMocks.getImageBase64).not.toHaveBeenCalled();

    makeAllVisible();
    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(1));
  });

  it('caps in-flight image requests at three', async () => {
    const pending: Array<(value: string) => void> = [];
    fsMocks.getImageBase64.mockImplementation(() => new Promise<string>((resolve) => pending.push(resolve)));

    render(
      <>
        {[1, 2, 3, 4, 5].map((index) => (
          <FilePreview key={index} path={`/tmp/lazy-${index}.png`} onRemove={vi.fn()} />
        ))}
      </>
    );

    await flushTimers();
    expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(3);

    pending[0](DATA_URL);
    await flushTimers();
    expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(4);

    pending[1](DATA_URL);
    pending[2](DATA_URL);
    await flushTimers();
    expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(5);

    for (const resolve of pending) resolve(DATA_URL);
    await flushTimers();
  });

  it('disconnects the observer and requests nothing after unmount', async () => {
    MockIntersectionObserver.autoVisible = false;
    const { unmount } = render(<FilePreview path='/tmp/unmounted.png' onRemove={vi.fn()} />);

    await flushTimers();
    unmount();

    expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0);
    for (const observer of MockIntersectionObserver.instances) {
      expect(observer.disconnected).toBe(true);
    }

    makeAllVisible();
    await flushTimers();
    expect(fsMocks.getImageBase64).not.toHaveBeenCalled();
  });

  it('never requests image data for non-image attachments', async () => {
    render(<FilePreview path='/tmp/document.pdf' onRemove={vi.fn()} />);

    await flushTimers();
    expect(fsMocks.getImageBase64).not.toHaveBeenCalled();
  });

  it('sends the workspace with getImageBase64 when provided and omits it otherwise (P5-1624)', async () => {
    const first = render(<FilePreview path='/tmp/ws-shot.png' workspace='/workspace/demo' onRemove={vi.fn()} />);
    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(1));
    expect(fsMocks.getImageBase64.mock.calls[0][0]).toStrictEqual({
      path: '/tmp/ws-shot.png',
      workspace: '/workspace/demo',
    });
    first.unmount();

    fsMocks.getImageBase64.mockClear();
    render(<FilePreview path='/tmp/no-ws-shot.png' onRemove={vi.fn()} />);
    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(1));
    // Unchanged payload for callers that do not pass a workspace.
    expect(fsMocks.getImageBase64.mock.calls[0][0]).toStrictEqual({ path: '/tmp/no-ws-shot.png' });
  });
});
