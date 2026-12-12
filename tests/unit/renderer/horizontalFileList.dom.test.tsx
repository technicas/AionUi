/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression test for #3656: a message with many attached files stretched the
 * chat area and produced a page-level horizontal scrollbar. The fix bounds the
 * HorizontalFileList to the available conversation width so the inner strip
 * scrolls instead of the whole chat area widening.
 */

import React from 'react';
import { act, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import HorizontalFileList from '@/renderer/components/media/HorizontalFileList';

const flushAnimationFrames = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

describe('HorizontalFileList width bounding (#3656)', () => {
  it('bounds the root and scroll container so the strip can shrink and scroll internally', () => {
    const { container } = render(
      <HorizontalFileList>
        <div>file-a</div>
        <div>file-b</div>
        <div>file-c</div>
      </HorizontalFileList>
    );

    // Root wrapper must allow shrinking below content size.
    const root = container.firstElementChild as HTMLElement;
    expect(root.className).toContain('min-w-0');
    expect(root.className).toContain('max-w-full');

    // Inner scroll container keeps horizontal scroll and is width-bounded so
    // overflowing files scroll inside the strip rather than stretching layout.
    const scrollContainer = root.firstElementChild as HTMLElement;
    expect(scrollContainer.className).toContain('overflow-x-auto');
    expect(scrollContainer.className).toContain('min-w-0');
    expect(scrollContainer.className).toContain('max-w-full');
    expect(scrollContainer.className).toContain('w-full');
  });
});

/**
 * 上游 #4264：children 是每次渲染都新建的数组，挂在 useEffect 依赖上会让父组件任意
 * 重渲染都强制读一次 scrollWidth/clientWidth。改为 MutationObserver 后，只有 DOM
 * 结构真的变化才重算。这里用属性 getter 计数，直接观测「布局读取次数」。
 *
 * Upstream #4264: `children` is a new array each render, so as an effect dependency it
 * forced a layout read on every parent render. With MutationObserver the check only runs
 * on real DOM changes; counting property gets observes the reads directly.
 */
const counter = (value: number, onRead: () => void) => ({
  configurable: true,
  get: () => {
    onRead();
    return value;
  },
});

describe('HorizontalFileList layout-read cost (#4264)', () => {
  it('does not re-read layout when only the children array identity changes', async () => {
    const { container, rerender } = render(
      <HorizontalFileList>
        <div key='a'>file-a</div>
        <div key='b'>file-b</div>
      </HorizontalFileList>
    );
    const scroller = container.firstElementChild?.firstElementChild as HTMLElement;

    let reads = 0;
    const onRead = () => {
      reads += 1;
    };
    Object.defineProperty(scroller, 'scrollWidth', counter(300, onRead));
    Object.defineProperty(scroller, 'clientWidth', counter(100, onRead));

    await flushAnimationFrames();
    reads = 0;

    // New array identity, same elements → React produces no DOM mutation.
    rerender(
      <HorizontalFileList>
        <div key='a'>file-a</div>
        <div key='b'>file-b</div>
      </HorizontalFileList>
    );
    await flushAnimationFrames();

    expect(reads).toBe(0);
  });

  it('recalculates when children actually change', async () => {
    const { container, rerender } = render(
      <HorizontalFileList>
        <div key='a'>file-a</div>
      </HorizontalFileList>
    );
    const scroller = container.firstElementChild?.firstElementChild as HTMLElement;

    let reads = 0;
    const onRead = () => {
      reads += 1;
    };
    Object.defineProperty(scroller, 'scrollWidth', counter(300, onRead));
    Object.defineProperty(scroller, 'clientWidth', counter(100, onRead));

    await flushAnimationFrames();
    reads = 0;

    rerender(
      <HorizontalFileList>
        <div key='a'>file-a</div>
        <div key='b'>file-b</div>
      </HorizontalFileList>
    );
    await flushAnimationFrames();

    expect(reads).toBeGreaterThan(0);
  });
});
