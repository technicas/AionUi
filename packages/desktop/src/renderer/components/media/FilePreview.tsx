/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Close } from '@icon-park/react';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatByteSize } from '@/renderer/services/i18n/format';
import { getFileExtension, getUploadedFileMetadata } from '@/renderer/services/FileService';
import { scheduleImageBase64 } from '@/renderer/services/imageBase64Queue';
import { ipcBridge } from '@/common';
import { Image, Tooltip } from '@arco-design/web-react';
import { usePreviewImageIndex } from '@/renderer/pages/conversation/Messages/components/previewImageIndex';
import fileIcon from '@/renderer/assets/icons/file-icon.svg';

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg']);

// Substring from the base64-encoded "Image not found" placeholder SVG returned by getImageBase64 on ENOENT.
// This is the aligned base64 encoding of ">Image not found<" within the SVG data URL.
const IMAGE_NOT_FOUND_B64_MARKER = 'kltYWdlIG5vdCBmb3VuZD';
const MAX_IMAGE_RETRIES = 5;
const IMAGE_RETRY_DELAY_MS = 800;

const isImageFile = (path: string): boolean => {
  const ext = path.toLowerCase().slice(path.lastIndexOf('.'));
  return IMAGE_EXTS.has(ext);
};

interface FilePreviewProps {
  path: string;
  onRemove: () => void;
  readonly?: boolean;
  /** Optional tooltip shown on the chip (e.g. "sent as a file path"). */
  hint?: string;
  /**
   * File size in bytes when the caller already knows it. Supplying it (or rendering a
   * path this session just uploaded) avoids the per-chip `/api/fs/metadata` request.
   *
   * 调用方已知文件大小时传入；或本会话刚上传过的路径（FileService 缓存命中），
   * 都不再为每个 chip 发 `/api/fs/metadata`。
   */
  size?: number;
  /**
   * P5-1624: conversation workspace forwarded to `/api/fs/image-base64` so the backend can
   * validate the image path against the client root (e.g. tool images persisted in a managed
   * fallback dir or a read-only workspace). Omit it to keep the legacy `{ path }` payload.
   */
  workspace?: string;
}

const FilePreview: React.FC<FilePreviewProps> = ({ path, onRemove, readonly = false, hint, size, workspace }) => {
  // Defensive check: ensure path is a string
  if (typeof path !== 'string') {
    console.error('[FilePreview] Invalid path type:', typeof path, path);
    return null;
  }

  const isImage = isImageFile(path);
  // 直接从路径中提取文件名，不清理时间戳后缀
  // Extract filename directly from path without cleaning timestamp suffix
  const file_name = path.split(/[\\/]/).pop() || '';
  const fileExt = getFileExtension(path).toUpperCase().replace('.', '');
  const { i18n } = useTranslation();
  // Dense index inside the message PreviewGroup; null/undefined outside it (BUG-111).
  const previewIndex = usePreviewImageIndex();
  const [imageUrl, setImageUrl] = useState<string>('');
  const [fileSize, setFileSize] = useState<string>('');

  useEffect(() => {
    /**
     * 已知大小就直接格式化，不再请求后端：调用方传入的 `size` 优先，其次是本会话
     * 上传时缓存的元数据。两者都没有（历史消息、外部路径）才回源。
     *
     * Use a known size when available — the `size` prop first, then this session's
     * upload cache — and only fall back to `/api/fs/metadata` for historical/unknown paths.
     */
    const knownSize = typeof size === 'number' ? size : getUploadedFileMetadata(path)?.size;
    if (typeof knownSize === 'number') {
      setFileSize(formatByteSize(knownSize, i18n.language));
    } else {
      ipcBridge.fs.getFileMetadata
        .invoke({ path })
        .then((metadata) => {
          setFileSize(formatByteSize(metadata.size, i18n.language));
        })
        .catch((error) => {
          console.error('[FilePreview] Failed to get file metadata:', { path, error });
        });
    }
  }, [path, size, i18n.language]);

  /**
   * 缩略图懒加载（上游 #4264 第二项）：只有 chip 接近视口（rootMargin 200px）才请求整图；
   * 请求经 `scheduleImageBase64` 排队，同时最多 3 个。卸载或路径变化时断开观察器并 abort
   * 排队项，避免组件已消失还发请求。data URL 没有可 revoke 的对象 URL；组件卸载后 state
   * 自然释放，不做跨组件缓存（再次进入视口会重新请求，换取内存上限可控）。
   *
   * Lazy thumbnails (upstream #4264, part 2): request the full image only when the chip is
   * near the viewport (200px rootMargin), queued behind a 3-in-flight gate. Unmount/path
   * change disconnects the observer and aborts queued work. Data URLs have no object URL to
   * revoke; state is released with the component and there is no cross-component cache, so
   * scrolling back re-requests in exchange for a bounded memory footprint.
   */
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isImage) return undefined;

    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    let observer: IntersectionObserver | undefined;

    const loadImage = (retryCount = 0) => {
      if (cancelled || controller.signal.aborted) return;
      // P5-1624: only include the workspace when the caller provides one, so existing callers
      // keep sending the exact same `{ path }` body.
      const request = workspace ? { path, workspace } : { path };
      scheduleImageBase64(() => ipcBridge.fs.getImageBase64.invoke(request), controller.signal)
        .then((base64) => {
          if (cancelled) return;
          if (!base64) {
            setImageUrl('');
            return;
          }
          if (base64.includes(IMAGE_NOT_FOUND_B64_MARKER) && retryCount < MAX_IMAGE_RETRIES) {
            // 只对已经进入视口的项重试；卸载/离开后取消。
            retryTimer = setTimeout(() => loadImage(retryCount + 1), IMAGE_RETRY_DELAY_MS);
          } else {
            setImageUrl(base64);
          }
        })
        .catch((error) => {
          if (cancelled || controller.signal.aborted) return;
          console.error('[FilePreview] Failed to load image:', { path, error });
        });
    };

    const target = containerRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      loadImage();
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            loadImage();
          }
        },
        { rootMargin: '200px' }
      );
      observer.observe(target);
    }

    return () => {
      cancelled = true;
      controller.abort();
      observer?.disconnect();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isImage, path, workspace]);

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onRemove();
  };

  const withHint = (chip: React.ReactElement) => (hint ? <Tooltip content={hint}>{chip}</Tooltip> : chip);

  /**
   * 缩略图必须保持原始比例（上游 #4277）：固定 60×60 外框不变，用 contain 让图片在框内
   * 留边而不是被裁切；外框铺 bg-3，加载占位与留边同色，避免加载前后跳动。
   *
   * Arco 的 Image 把 className/style 落在 **wrapper div** 上，内层 <img> 固定是
   * `arco-image-img`，所以用 UnoCSS 任意变体 `[&_img]:object-contain` 把 object-fit
   * 打到内层 img 上。
   *
   * The thumbnail must preserve the source aspect ratio (upstream #4277): keep the
   * 60×60 frame and use contain so wide/tall images letterbox instead of cropping; the
   * frame gets bg-3 so placeholder and letterboxing share the same colour.
   *
   * Arco's Image applies className/style to its WRAPPER div and the inner <img> is always
   * `arco-image-img`, hence the UnoCSS arbitrary variant targeting the child.
   */
  if (isImage) {
    if (previewIndex === undefined) {
      // Inside the message PreviewGroup but the dense index is not assigned yet
      // (one layout-effect tick). Mounting Arco Image now would freeze a global
      // uuid as its registration id, so keep the same 60x60 frame for that tick.
      return withHint(
        <div ref={containerRef} className='relative inline-block'>
          <div className='rd-8px overflow-hidden border-1px border-solid border-arco-2 bg-3'>
            <div className='w-60px h-60px bg-3' />
          </div>
        </div>
      );
    }
    return withHint(
      <div ref={containerRef} className='relative inline-block'>
        <div className='rd-8px overflow-hidden border-1px border-solid border-arco-2 bg-3'>
          <Image
            key={previewIndex ?? 'standalone'}
            index={previewIndex ?? undefined}
            src={imageUrl}
            alt={file_name}
            width={60}
            height={60}
            className='[&_img]:object-contain cursor-pointer'
            style={{ display: imageUrl ? 'block' : 'none' }}
            preview={Boolean(imageUrl)}
          />
          {!imageUrl && <div className='w-60px h-60px bg-3'></div>}
        </div>
        {!readonly && (
          <div
            className='absolute -top-4px -end-4px w-16px h-16px rd-50% bg-white dark:bg-gray-700 cursor-pointer flex items-center justify-center shadow-md hover:shadow-lg transition-all z-10 border-1px border-solid border-gray-200 dark:border-gray-600'
            onClick={handleRemove}
          >
            <Close theme='filled' size='10' fill='var(--text-secondary)' />
          </div>
        )}
      </div>
    );
  }

  return withHint(
    <div className='relative inline-block mb-10px'>
      <div
        className='h-60px flex items-center gap-12px px-12px rd-8px bg-2 border border-solid'
        style={{ borderColor: 'var(--border-base)', boxShadow: '0 0 0 1px rgba(0,0,0,0.02)' }}
      >
        <div className='w-40px h-40px rd-8px flex items-center justify-center flex-shrink-0'>
          <img className='w-full h-full object-contain' src={fileIcon} alt='File Icon' />
        </div>
        <div className='flex flex-col gap-2px min-w-0'>
          <span className='text-14px text-t-primary max-w-150px truncate'>{file_name}</span>
          <span className='text-12px text-t-secondary'>
            {fileExt}: {fileSize || '...'}
          </span>
        </div>
      </div>
      {!readonly && (
        <div
          className='absolute -top-4px -end-4px w-16px h-16px rd-50% bg-white dark:bg-gray-700 cursor-pointer flex items-center justify-center shadow-md hover:shadow-lg transition-all z-10 border-1px border-solid border-gray-200 dark:border-gray-600'
          onClick={handleRemove}
        >
          <Close theme='filled' size='10' fill='var(--text-secondary)' />
        </div>
      )}
    </div>
  );
};

export default FilePreview;
