/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Image } from '@arco-design/web-react';
import FilePreview from '@/renderer/components/media/FilePreview';
import MessageToolGroup from '@/renderer/pages/conversation/Messages/components/MessageToolGroup';
import { ImagePreviewContext } from '@/renderer/pages/conversation/Messages/MessageList';
import { PreviewImageIndexProvider } from '@/renderer/pages/conversation/Messages/components/previewImageIndex';
import type { IMessageToolGroup } from '@/common/chat/chatLib';

const IMAGE_DATA: Record<string, string> = {
  '/img/one.png': 'data:image/png;base64,ONE',
  '/img/middle.png': 'data:image/png;base64,MIDDLE',
  '/img/two.png': 'data:image/png;base64,TWO',
};

vi.mock('@/common', () => ({
  ipcBridge: {
    fs: {
      getImageBase64: {
        invoke: vi.fn(async ({ path }: { path: string }) => IMAGE_DATA[path] ?? ''),
      },
      getFileMetadata: {
        invoke: vi.fn(async () => ({ size: 10 })),
      },
    },
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
    i18n: { language: 'en' },
  }),
}));

/** Mimics the custom-component boundary that hid the images from PreviewGroup. */
const CustomWrapper: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <div className='custom-wrapper'>{children}</div>
);

const previewImage = () => document.querySelector<HTMLImageElement>('.arco-image-preview-img');
const arrowLeft = () => document.querySelector<HTMLElement>('.arco-image-preview-arrow-left');
const arrowRight = () => document.querySelector<HTMLElement>('.arco-image-preview-arrow-right');

const openFirstThumbnail = async () => {
  const thumbs = await waitFor(() => {
    const nodes = document.querySelectorAll<HTMLImageElement>('.arco-image-img');
    expect(nodes.length).toBeGreaterThan(0);
    expect(nodes[0].getAttribute('src')).toBeTruthy();
    return nodes;
  });
  // jsdom does not load data URLs; mark every thumbnail as loaded so Arco mounts
  // its ImagePreview (it renders only after onLoad).
  thumbs.forEach((thumb) => fireEvent.load(thumb));
  fireEvent.click(thumbs[0]);
  await waitFor(() => expect(previewImage()).not.toBeNull());
};

describe('multi-image preview arrows (BUG-111)', () => {
  beforeEach(() => {
    // The shared setup's observer never fires; thumbnails must be "visible" to load.
    class VisibleIntersectionObserver {
      root = null;
      rootMargin = '';
      thresholds = [];
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [{ isIntersecting: true, target } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver
        );
      }
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    vi.stubGlobal('IntersectionObserver', VisibleIntersectionObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('switches between two attachments wrapped in custom components', async () => {
    render(
      <Image.PreviewGroup>
        <PreviewImageIndexProvider>
          <CustomWrapper>
            <FilePreview path='/img/one.png' onRemove={() => undefined} readonly />
          </CustomWrapper>
          <CustomWrapper>
            <FilePreview path='/img/two.png' onRemove={() => undefined} readonly />
          </CustomWrapper>
        </PreviewImageIndexProvider>
      </Image.PreviewGroup>
    );

    await openFirstThumbnail();
    expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/one.png']);
    expect(arrowLeft()?.className).toContain('arco-image-preview-arrow-disabled');

    fireEvent.click(arrowRight()!);
    await waitFor(() => expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/two.png']));
    expect(arrowRight()?.className).toContain('arco-image-preview-arrow-disabled');

    fireEvent.click(arrowLeft()!);
    await waitFor(() => expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/one.png']));
    expect(arrowLeft()?.className).toContain('arco-image-preview-arrow-disabled');
  });

  it('switches between a message attachment and a tool-group image', async () => {
    const toolMessage: IMessageToolGroup = {
      id: 'tool-group-1',
      msg_id: 'tool-group-1',
      conversation_id: 'conv-1',
      type: 'tool_group',
      position: 'left',
      createdAt: Date.now(),
      content: [
        {
          call_id: 'call-1',
          name: 'ImageGeneration',
          description: 'generated',
          render_output_as_markdown: false,
          status: 'Success',
          result_display: { img_url: '/img/two.png', relative_path: 'two.png' },
        },
      ],
    };

    render(
      <Image.PreviewGroup>
        <PreviewImageIndexProvider>
          <ImagePreviewContext.Provider value={{ inPreviewGroup: true }}>
            <CustomWrapper>
              <FilePreview path='/img/one.png' onRemove={() => undefined} readonly />
            </CustomWrapper>
            <MessageToolGroup message={toolMessage} />
          </ImagePreviewContext.Provider>
        </PreviewImageIndexProvider>
      </Image.PreviewGroup>
    );

    await waitFor(() => {
      expect(document.querySelectorAll('.arco-image-img').length).toBe(2);
    });
    await openFirstThumbnail();
    expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/one.png']);

    fireEvent.click(arrowRight()!);
    await waitFor(() => expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/two.png']));
    expect(screen.queryByTestId('missing')).not.toBeInTheDocument();
  });

  it('keeps switching working after a middle image unmounts', async () => {
    const Harness = () => {
      const [showMiddle, setShowMiddle] = React.useState(true);
      return (
        <>
          <button type='button' onClick={() => setShowMiddle(false)}>
            remove-middle
          </button>
          <Image.PreviewGroup>
            <PreviewImageIndexProvider>
              <CustomWrapper>
                <FilePreview path='/img/one.png' onRemove={() => undefined} readonly />
              </CustomWrapper>
              {showMiddle && (
                <CustomWrapper>
                  <FilePreview path='/img/middle.png' onRemove={() => undefined} readonly />
                </CustomWrapper>
              )}
              <CustomWrapper>
                <FilePreview path='/img/two.png' onRemove={() => undefined} readonly />
              </CustomWrapper>
            </PreviewImageIndexProvider>
          </Image.PreviewGroup>
        </>
      );
    };

    render(<Harness />);
    await waitFor(() => expect(document.querySelectorAll('.arco-image-img').length).toBe(3));
    fireEvent.click(screen.getByRole('button', { name: 'remove-middle' }));
    await waitFor(() => expect(document.querySelectorAll('.arco-image-img').length).toBe(2));

    await openFirstThumbnail();
    expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/one.png']);

    fireEvent.click(arrowRight()!);
    await waitFor(() => expect(previewImage()?.getAttribute('src')).toBe(IMAGE_DATA['/img/two.png']));
  });
});
