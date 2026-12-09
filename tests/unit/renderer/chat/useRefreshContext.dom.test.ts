/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRefreshContext } from '@/renderer/hooks/chat/useRefreshContext';
import type { AcpModelInfo } from '@/common/types/platform/acpTypes';

const modelInfo = (ids: string[], current: string): AcpModelInfo => ({
  current_model_id: current,
  current_model_label: current,
  available_models: ids.map((id) => ({ id, label: id.toUpperCase() })),
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useRefreshContext', () => {
  it('switches to another model, waits, and switches back', async () => {
    const setConfigOption = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() =>
      useRefreshContext({
        model_info: modelInfo(['a', 'b'], 'a'),
        modelOptionId: 'model',
        setConfigOption,
      })
    );

    const promise = result.current.run();
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toBe('success');
    expect(setConfigOption.mock.calls).toEqual([
      ['model', 'b'],
      ['model', 'a'],
    ]);
  });

  it('reports a single-model conversation without switching', async () => {
    const setConfigOption = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() =>
      useRefreshContext({
        model_info: modelInfo(['a'], 'a'),
        modelOptionId: 'model',
        setConfigOption,
      })
    );

    await expect(result.current.run()).resolves.toBe('single');
    expect(setConfigOption).not.toHaveBeenCalled();
  });

  it('reports unavailable when there is no model list or option id', async () => {
    const setConfigOption = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() =>
      useRefreshContext({ model_info: null, modelOptionId: 'model', setConfigOption })
    );
    await expect(result.current.run()).resolves.toBe('unavailable');

    const second = renderHook(() =>
      useRefreshContext({ model_info: modelInfo(['a', 'b'], 'a'), modelOptionId: null, setConfigOption })
    );
    await expect(second.result.current.run()).resolves.toBe('unavailable');
    expect(setConfigOption).not.toHaveBeenCalled();
  });

  it('returns failed when a switch rejects and never retries', async () => {
    const setConfigOption = vi.fn().mockRejectedValue(new Error('switch rejected'));
    const { result } = renderHook(() =>
      useRefreshContext({ model_info: modelInfo(['a', 'b'], 'a'), modelOptionId: 'model', setConfigOption })
    );

    await expect(result.current.run()).resolves.toBe('failed');
    expect(setConfigOption).toHaveBeenCalledTimes(1);
  });

  it('rejects a concurrent invocation with busy', async () => {
    const setConfigOption = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() =>
      useRefreshContext({ model_info: modelInfo(['a', 'b'], 'a'), modelOptionId: 'model', setConfigOption })
    );

    const first = result.current.run();
    await expect(result.current.run()).resolves.toBe('busy');
    await vi.runAllTimersAsync();
    await expect(first).resolves.toBe('success');
  });
});
