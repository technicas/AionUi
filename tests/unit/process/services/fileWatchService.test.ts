/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFileWatchService, type FileWatchFactory } from '@/process/services/fileWatchService';

type Listener = (eventType: string, filename: string | Buffer | null) => void;

function makeWatcherHarness() {
  const events = new Map<string, Listener>();
  const closed: string[] = [];
  const watch: FileWatchFactory = (directory, listener) => {
    events.set(directory, listener);
    return { close: () => closed.push(directory) };
  };
  const emit = (directory: string, filename: string | null) => {
    events.get(directory)?.('change', filename);
  };
  return { watch, emit, closed };
}

describe('createFileWatchService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('watches the parent directory and reports a matching basename', () => {
    const harness = makeWatcherHarness();
    const onChange = vi.fn();
    const service = createFileWatchService({ watch: harness.watch, onChange });
    const file = path.resolve('fixtures', 'report.md');

    const id = service.subscribe(file);
    harness.emit(path.dirname(file), path.basename(file));
    vi.advanceTimersByTime(200);

    expect(onChange).toHaveBeenCalledWith(id, file);
  });

  it('ignores sibling files in the watched directory', () => {
    const harness = makeWatcherHarness();
    const onChange = vi.fn();
    const service = createFileWatchService({ watch: harness.watch, onChange });
    const file = path.resolve('fixtures', 'report.md');

    service.subscribe(file);
    harness.emit(path.dirname(file), 'other.md');
    vi.advanceTimersByTime(200);

    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports when the platform cannot name the changed entry', () => {
    const harness = makeWatcherHarness();
    const onChange = vi.fn();
    const service = createFileWatchService({ watch: harness.watch, onChange });
    const file = path.resolve('fixtures', 'report.md');

    const id = service.subscribe(file);
    harness.emit(path.dirname(file), null);
    vi.advanceTimersByTime(200);

    expect(onChange).toHaveBeenCalledWith(id, file);
  });

  it('shares one watcher between subscriptions for the same file', () => {
    const harness = makeWatcherHarness();
    const onChange = vi.fn();
    const service = createFileWatchService({ watch: harness.watch, onChange });
    const file = path.resolve('fixtures', 'report.md');

    const first = service.subscribe(file);
    const second = service.subscribe(file);
    harness.emit(path.dirname(file), path.basename(file));
    vi.advanceTimersByTime(200);

    expect(service.activeIds()).toHaveLength(2);
    expect(onChange.mock.calls).toEqual([
      [first, file],
      [second, file],
    ]);
  });

  it('keeps the watcher until the last subscription is released', () => {
    const harness = makeWatcherHarness();
    const service = createFileWatchService({ watch: harness.watch, onChange: vi.fn() });
    const file = path.resolve('fixtures', 'report.md');

    const first = service.subscribe(file);
    const second = service.subscribe(file);

    service.unsubscribe(first);
    expect(harness.closed).toEqual([]);

    service.unsubscribe(second);
    expect(harness.closed).toEqual([path.dirname(file)]);
    expect(service.activeIds()).toEqual([]);
  });

  it('closes every watcher on dispose', () => {
    const harness = makeWatcherHarness();
    const service = createFileWatchService({ watch: harness.watch, onChange: vi.fn() });
    service.subscribe(path.resolve('fixtures', 'a.md'));
    service.subscribe(path.resolve('fixtures', 'b.md'));

    service.dispose();

    expect(harness.closed).toHaveLength(2);
    expect(service.activeIds()).toEqual([]);
  });
});
