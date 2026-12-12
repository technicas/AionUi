/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 上游 #4264：批量上传原本串行（总耗时 = 每个文件相加），且全部完成才回填一次 UI。
 * `mapWithConcurrency` 是改造后的并发原语，这里钉住三个契约：
 *   - 同时在飞的任务不超过上限；
 *   - 完成顺序可以乱，但返回数组保持输入顺序；
 *   - 单个任务返回 undefined（失败/取消）不会停掉其余任务，且不触发回填回调。
 *
 * Upstream #4264: batch uploads were serial and only flushed to the UI once at the end.
 * `mapWithConcurrency` is the replacement primitive; these tests pin the contract:
 * bounded in-flight work, input-order results, and one `undefined` (failed/cancelled)
 * item neither stopping the others nor firing the completion callback.
 */

import { describe, expect, it } from 'vitest';

import { mapWithConcurrency } from '@/renderer/services/FileService';

type Pending = Map<number, (value: number | undefined) => void>;

const startBatch = (items: number[], limit: number, onResult?: (value: number, index: number) => void) => {
  const pending: Pending = new Map();
  let active = 0;
  let maxActive = 0;

  const promise = mapWithConcurrency(
    items,
    limit,
    (item) =>
      new Promise<number | undefined>((resolve) => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        pending.set(item, (value) => {
          active -= 1;
          pending.delete(item);
          resolve(value);
        });
      }),
    onResult
  );

  return {
    promise,
    pending,
    maxActive: () => maxActive,
  };
};

/** Let the worker pool start its next item after a resolution. */
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('mapWithConcurrency — batch upload primitive (#4264)', () => {
  it('never runs more than the limit in flight', async () => {
    const batch = startBatch([1, 2, 3, 4, 5, 6, 7, 8], 3);

    await tick();
    expect(batch.pending.size).toBe(3);

    batch.pending.get(1)?.(1);
    await tick();
    expect(batch.pending.size).toBe(3);
    expect(batch.maxActive()).toBe(3);

    for (const item of [2, 3, 4, 5, 6, 7, 8]) {
      batch.pending.get(item)?.(item);
      await tick();
    }

    await expect(batch.promise).resolves.toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(batch.maxActive()).toBe(3);
  });

  it('keeps input order in the result while reporting completions out of order', async () => {
    const completed: number[] = [];
    const batch = startBatch([1, 2, 3], 2, (value) => completed.push(value));

    await tick();
    batch.pending.get(2)?.(2);
    await tick();
    batch.pending.get(1)?.(1);
    await tick();
    batch.pending.get(3)?.(3);

    await expect(batch.promise).resolves.toEqual([1, 2, 3]);
    expect(completed).toEqual([2, 1, 3]);
  });

  it('lets one failure finish the rest without firing its callback', async () => {
    const completed: number[] = [];
    const batch = startBatch([1, 2, 3, 4], 2, (value) => completed.push(value));

    await tick();
    // The real worker swallows per-file failures and resolves undefined.
    batch.pending.get(1)?.(undefined);
    await tick();
    batch.pending.get(2)?.(2);
    await tick();
    batch.pending.get(3)?.(3);
    await tick();
    batch.pending.get(4)?.(4);

    const results = await batch.promise;
    expect(results).toEqual([undefined, 2, 3, 4]);
    expect(completed).toEqual([2, 3, 4]);
  });
});
