/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { getBaseUrl } from '@/common/adapter/httpBridge';
import { trackUpload, type UploadSource } from '@/renderer/hooks/file/useUploadState';

/** Sentinel error message used when an upload is cancelled by the caller. */
export const UPLOAD_ABORTED_ERROR = 'Upload aborted';

export interface UploadFileOptions {
  /** Cancel the upload from the outside. Closing the XHR also frees the backend connection. */
  signal?: AbortSignal;
}

/**
 * Upload a file to the backend via HTTP multipart.
 *
 * Works in both Electron (via `http://127.0.0.1:<backendPort>`) and WebUI
 * (same-origin reverse-proxied). Conversation-bound uploads go to the
 * workspace uploads directory; pre-conversation uploads go to temp storage.
 *
 * Field names match the backend contract exactly (snake_case): `file`,
 * `file_name` (optional), `conversation_id` (optional). The response is
 * `ApiResponse<String>` where `data` is the absolute file path on disk.
 *
 * @param onProgress Optional callback receiving upload percentage (0-100).
 * @param options    Optional bag — currently supports an `AbortSignal` so callers can cancel.
 */
export async function uploadFileViaHttp(
  file: File,
  conversation_id?: string,
  onProgress?: (percent: number) => void,
  file_name?: string,
  options?: UploadFileOptions
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  if (file_name) {
    formData.append('file_name', file_name);
  }
  if (conversation_id) {
    formData.append('conversation_id', conversation_id);
  }

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${getBaseUrl()}/api/fs/upload`);

    // Wire AbortSignal → xhr.abort. Closing the XHR tears down the underlying
    // socket; the backend (axum/multer) treats the truncated multipart body as
    // a client disconnect and stops reading. No explicit cancel IPC needed.
    const signal = options?.signal;
    let onSignalAbort: (() => void) | null = null;
    if (signal) {
      if (signal.aborted) {
        // Caller asked to abort before send — bail out without opening a socket.
        reject(new Error(UPLOAD_ABORTED_ERROR));
        return;
      }
      onSignalAbort = () => {
        try {
          xhr.abort();
        } catch {
          /* ignore */
        }
      };
      signal.addEventListener('abort', onSignalAbort);
    }

    const detachSignal = (): void => {
      if (signal && onSignalAbort) {
        signal.removeEventListener('abort', onSignalAbort);
        onSignalAbort = null;
      }
    };

    if (onProgress) {
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      });
    }

    xhr.addEventListener('load', () => {
      detachSignal();
      if (xhr.status === 413) {
        reject(new Error('FILE_TOO_LARGE'));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
        return;
      }
      try {
        const result = JSON.parse(xhr.responseText) as { success: boolean; data?: string };
        if (!result.success || typeof result.data !== 'string' || !result.data) {
          reject(new Error('Upload failed: server returned unsuccessful response'));
        } else {
          resolve(result.data);
        }
      } catch {
        reject(new Error('Upload failed: invalid server response'));
      }
    });

    xhr.addEventListener('error', () => {
      detachSignal();
      reject(new Error('Upload failed: network error'));
    });

    xhr.addEventListener('abort', () => {
      detachSignal();
      reject(new Error(UPLOAD_ABORTED_ERROR));
    });

    xhr.send(formData);
  });
}

// ===== 文件类型支持配置 =====
// 注意：当前为预先设计的架构，支持所有文件类型
// 以下常量为将来可能的文件类型过滤功能预留

/** 支持的图片文件扩展名 */
export const imageExts = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];

/** 支持的音频文件扩展名 */
export const audioExts = ['.mp3', '.wav', '.m4a', '.ogg', '.flac'];

/** 支持的文档文件扩展名 */
export const documentExts = ['.pdf', '.doc', '.docx', '.pptx', '.xlsx', '.odt', '.odp', '.ods'];

/** 支持的文本文件扩展名 */
export const textExts = [
  '.txt',
  '.md',
  '.json',
  '.xml',
  '.csv',
  '.log',
  '.js',
  '.ts',
  '.jsx',
  '.tsx',
  '.html',
  '.css',
  '.scss',
  '.py',
  '.java',
  '.cpp',
  '.c',
  '.h',
  '.go',
  '.rs',
  '.yml',
  '.yaml',
  '.toml',
  '.ini',
  '.conf',
  '.config',
];

/** 所有支持的文件扩展名（预先设计，当前实际接受所有文件类型） */
export const allSupportedExts = [...imageExts, ...audioExts, ...documentExts, ...textExts];

// 文件元数据接口
export interface FileMetadata {
  name: string;
  path: string;
  size: number;
  type: string;
  lastModified: number;
}

/**
 * 小并发上传的并发度。串行上传让 50 个文件的总耗时等于逐个相加；并发 4 路在
 * 本地后端与远程 WebUI 下都能明显缩短首尾延迟，同时不会打满连接池。
 *
 * Concurrency for batch uploads. Serial uploads made total latency the sum of every
 * file; four in flight helps both local and remote WebUI without flooding connections.
 */
export const UPLOAD_CONCURRENCY = 4;

/**
 * 同一会话内上传过的文件元数据缓存，供附件 chip 复用，避免每个 chip 挂载时再请求
 * `/api/fs/metadata`。上传路径唯一且不可变，键按 path 缓存即可；上限 1000 条防止
 * 长会话无限增长（超出后先淘汰最早插入的键）。
 *
 * Metadata of files uploaded in this session, reused by attachment chips so each chip
 * does not re-request `/api/fs/metadata` on mount. Upload paths are unique and immutable,
 * so a path-keyed map is safe; capped at 1000 to bound a long session.
 */
const uploadedFileMetadataCache = new Map<string, FileMetadata>();
const UPLOADED_METADATA_CACHE_LIMIT = 1000;

export function rememberUploadedFileMetadata(metadata: FileMetadata): void {
  if (uploadedFileMetadataCache.size >= UPLOADED_METADATA_CACHE_LIMIT) {
    const oldest = uploadedFileMetadataCache.keys().next();
    if (!oldest.done) uploadedFileMetadataCache.delete(oldest.value);
  }
  uploadedFileMetadataCache.set(metadata.path, metadata);
}

export function getUploadedFileMetadata(path: string): FileMetadata | undefined {
  return uploadedFileMetadataCache.get(path);
}

/**
 * Run `worker` over `items` with at most `limit` in flight, preserving result order.
 *
 * The worker is expected to swallow its own per-item failures and return `undefined`
 * for them — one failed item must not cancel the others (the previous serial loop
 * simply `continue`d). `onResult` fires as each item settles, so the UI can append
 * finished files progressively instead of waiting for the whole batch.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R | undefined>,
  onResult?: (result: R, index: number) => void
): Promise<(R | undefined)[]> {
  const results: (R | undefined)[] = Array.from({ length: items.length }, () => undefined as R | undefined);
  const width = Math.max(1, Math.min(limit, items.length));
  let nextIndex = 0;

  const runWorker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      const result = await worker(items[index], index);
      results[index] = result;
      if (result !== undefined) onResult?.(result, index);
    }
  };

  await Promise.all(Array.from({ length: width }, runWorker));
  return results;
}

/**
 * 检查文件是否被支持
 * 注意：当前实现为预先设计的架构，支持所有文件类型
 * supportedExts 参数预留给将来的文件类型过滤功能
 *
 * @param _file_name 文件名（预留参数）
 * @param _supportedExts 支持的文件扩展名数组（预留参数）
 * @returns 总是返回 true，表示支持所有文件类型
 */
export function isSupportedFile(_file_name: string, _supportedExts: string[]): boolean {
  return true; // 预先设计：当前支持所有文件类型
}

// 获取文件扩展名
export function getFileExtension(file_name: string): string {
  const lastDotIndex = file_name.lastIndexOf('.');
  return lastDotIndex > -1 ? file_name.substring(lastDotIndex).toLowerCase() : '';
}

import { AIONUI_TIMESTAMP_REGEX } from '@/common/config/constants';
import { formatByteSize } from '@/renderer/services/i18n/format';

// 清理AionUI时间戳后缀，返回原始文件名
export function cleanAionUITimestamp(file_name: string): string {
  return file_name.replace(AIONUI_TIMESTAMP_REGEX, '$1');
}

// 从文件路径获取清理后的文件名（用于UI显示）
export function getCleanFileName(file_path: string): string {
  const file_name = file_path.split(/[\\/]/).pop() || '';
  return cleanAionUITimestamp(file_name);
}

// 从文件路径数组获取清理后的文件名数组（用于消息格式化）
export function getCleanFileNames(file_paths: string[]): string[] {
  return file_paths.map(getCleanFileName);
}

/**
 * 过滤支持的文件
 * 注意：由于 isSupportedFile 当前总是返回 true，此函数实际不会过滤任何文件
 * 这是预先设计的架构，为将来的文件类型过滤功能预留
 *
 * @param files 文件元数据数组
 * @param supportedExts 支持的文件扩展名数组（预留参数）
 * @returns 当前返回所有文件，未进行过滤
 */
export function filterSupportedFiles(files: FileMetadata[], supportedExts: string[]): FileMetadata[] {
  return files.filter((file) => isSupportedFile(file.name, supportedExts));
}

// 从拖拽事件中提取文件 (纯工具函数，不处理业务逻辑)
export function getFilesFromDropEvent(event: DragEvent): FileMetadata[] {
  const files: FileMetadata[] = [];

  if (!event.dataTransfer?.files) {
    return files;
  }

  for (let i = 0; i < event.dataTransfer.files.length; i++) {
    const file = event.dataTransfer.files[i];
    // Electron 32+ 移除了 File.path，改由 preload 暴露的 webUtils.getPathForFile
    // 提供绝对路径；旧版 Electron / 非 Electron 测试环境回退到遗留的 file.path。
    // In Electron 32+ (this app runs 37) `File.path` is undefined — the dropped
    // Finder item's absolute path must come from the preload bridge instead.
    const electronFile = file as File & { path?: string };

    files.push({
      name: file.name,
      path: window.electronAPI?.getPathForFile?.(file) || electronFile.path || '', // 原始路径，可能为空
      size: file.size,
      type: file.type,
      lastModified: file.lastModified,
    });
  }

  return files;
}

// 从拖拽事件中提取文本
export function getTextFromDropEvent(event: DragEvent): string {
  return event.dataTransfer?.getData('text/plain') || '';
}

// 格式化文件大小（统一走 i18n 感知的 formatByteSize）
// `decimals` defaults to 2 to preserve the previous behaviour; callers that must
// distinguish two nearby sizes (e.g. "just over the 1 MB limit" vs "1 MB") can ask
// for more precision. Pass the app language so the decimal separator follows it.
export function formatFileSize(bytes: number, decimals = 2, language?: string): string {
  return formatByteSize(bytes, language, decimals);
}

/**
 * 检查是否为图片文件
 * 注意：由于 isSupportedFile 当前总是返回 true，此函数实际总是返回 true
 * 预先设计的架构，为将来的文件类型判断功能预留
 * 当前未被使用，保留供将来扩展
 */
export function isImageFile(file_name: string): boolean {
  return isSupportedFile(file_name, imageExts);
}

/**
 * 检查是否为文档文件
 * 注意：由于 isSupportedFile 当前总是返回 true，此函数实际总是返回 true
 * 预先设计的架构，为将来的文件类型判断功能预留
 * 当前未被使用，保留供将来扩展
 */
export function isDocumentFile(file_name: string): boolean {
  return isSupportedFile(file_name, documentExts);
}

/**
 * 检查是否为文本文件
 * 注意：由于 isSupportedFile 当前总是返回 true，此函数实际总是返回 true
 * 预先设计的架构，为将来的文件类型判断功能预留
 * 当前未被使用，保留供将来扩展
 */
export function isTextFile(file_name: string): boolean {
  return isSupportedFile(file_name, textExts);
}

class FileServiceClass {
  /**
   * Process files from drag/drop, paste, or the attach button, uploading each
   * via HTTP multipart and returning the backend's managed stored path.
   *
   * Every file is uploaded — even Electron OS drags that expose an absolute
   * `path`. The chat send contract sends attachments as `upload` refs, and the
   * backend rejects any upload path that is not under its managed upload
   * directory (`temp_dir/aionui/...`). Passing the raw device path (the old
   * behaviour) now fails with "uploaded file path is outside the managed upload
   * directory", so we always route through the upload endpoint to obtain a
   * managed path.
   */
  async processDroppedFiles(
    files: FileList,
    conversation_id?: string,
    source: UploadSource = 'sendbox',
    onFileReady?: (file: FileMetadata) => void
  ): Promise<FileMetadata[]> {
    const fileList = Array.from({ length: files.length }, (_, index) => files[index]);
    let sizeError: Error | null = null;

    /**
     * 4 路并发，每个文件独立 AbortController；成功的文件立刻通过 onFileReady 回填，
     * 不再等整批结束。单文件失败（含用户取消）只跳过自己；FILE_TOO_LARGE 先记下，
     * 等其余文件跑完再抛出，调用方仍能弹一次大小错误提示，已成功的文件已回填。
     *
     * Four in flight, each file with its own AbortController. Successful files are handed
     * to `onFileReady` immediately instead of waiting for the batch. A failed file (including
     * a user abort) only skips itself; FILE_TOO_LARGE is remembered and thrown after the rest
     * finish, so the caller still shows one size toast while finished files stay in the UI.
     */
    const results = await mapWithConcurrency(
      fileList,
      UPLOAD_CONCURRENCY,
      async (file) => {
        const controller = new AbortController();
        const tracker = trackUpload(file.size, {
          source,
          name: file.name,
          conversationId: conversation_id || undefined,
          onAbort: () => controller.abort(),
        });
        try {
          const file_path = await uploadFileViaHttp(file, conversation_id || '', tracker.onProgress, undefined, {
            signal: controller.signal,
          });
          const metadata: FileMetadata = {
            name: file.name,
            path: file_path,
            size: file.size,
            type: file.type,
            lastModified: file.lastModified,
          };
          rememberUploadedFileMetadata(metadata);
          return metadata;
        } catch (error) {
          if (error instanceof Error && error.message === 'FILE_TOO_LARGE') {
            sizeError ??= error;
          } else if (!(error instanceof Error && error.message === UPLOAD_ABORTED_ERROR)) {
            console.error('Failed to upload file:', error);
          }
          return undefined;
        } finally {
          tracker.finish();
        }
      },
      onFileReady
    );

    if (sizeError) throw sizeError;
    return results.filter((metadata): metadata is FileMetadata => metadata !== undefined);
  }
}

export const FileService = new FileServiceClass();
