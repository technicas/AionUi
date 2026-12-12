/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 图片缩略图 base64 请求的并发闸门（上游 #4264 第二项）。
 *
 * 附件列表一次可能挂载几十张图；如果每张进入视口就立刻请求，后端会同时编码几十张
 * 整图并把它们全部留在渲染进程内存里。这里把同时在飞的上限压到 3 个，其余排队；
 * 排队项若在拿到槽位前已取消（组件卸载/离开视口），直接拒绝，不再发起请求。
 *
 * Concurrency gate for thumbnail base64 requests (upstream #4264, part 2). At most three
 * requests in flight; queued entries whose caller cancelled before acquiring a slot are
 * rejected without ever hitting the backend.
 */
export const IMAGE_BASE64_CONCURRENCY = 3;

const queue: Array<() => void> = [];
let active = 0;

const pump = () => {
  while (active < IMAGE_BASE64_CONCURRENCY && queue.length > 0) {
    const start = queue.shift();
    start?.();
  }
};

export function scheduleImageBase64<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        pump();
        return;
      }
      active += 1;
      task()
        .then(resolve, reject)
        .finally(() => {
          active -= 1;
          pump();
        });
    };

    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }

    queue.push(run);
    pump();
  });
}
