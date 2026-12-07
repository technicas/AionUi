/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  resolveWatchablePreviewPath,
  useLocalPreviewFileWatch,
} from '@/renderer/pages/conversation/Preview/context/useLocalPreviewFileWatch';

const { subscribeMock, unsubscribeMock, changedOnMock, changedListeners } = vi.hoisted(() => ({
  subscribeMock: vi.fn(),
  unsubscribeMock: vi.fn(),
  changedOnMock: vi.fn(),
  changedListeners: [] as Array<(event: { watchId: string; path: string }) => void>,
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    fileWatch: {
      subscribe: { invoke: subscribeMock },
      unsubscribe: { invoke: unsubscribeMock },
      changed: { on: changedOnMock },
    },
  },
}));

vi.mock('@/renderer/utils/platform', () => ({
  isElectronDesktop: () => true,
}));

type Props = {
  tabId?: string;
  path: string | null;
  shouldReload?: () => boolean;
  onChanged: () => void;
};

const Probe: React.FC<Props> = ({ tabId, path, shouldReload = () => true, onChanged }) => {
  useLocalPreviewFileWatch({ tabId, path, shouldReload, onChanged });
  return null;
};

const fireChanged = (watchId: string): void => {
  act(() => {
    for (const listener of changedListeners) listener({ watchId, path: '/tmp/report.md' });
  });
};

beforeEach(() => {
  subscribeMock.mockReset();
  unsubscribeMock.mockReset();
  changedOnMock.mockReset();
  changedListeners.length = 0;
  subscribeMock.mockResolvedValue({ watchId: 'watch-1' });
  unsubscribeMock.mockResolvedValue(undefined);
  changedOnMock.mockImplementation((listener: (event: { watchId: string; path: string }) => void) => {
    changedListeners.push(listener);
    return () => {
      const index = changedListeners.indexOf(listener);
      if (index >= 0) changedListeners.splice(index, 1);
    };
  });
});

describe('resolveWatchablePreviewPath', () => {
  it('watches absolute local and upload markdown refs', () => {
    expect(
      resolveWatchablePreviewPath({
        content_type: 'markdown',
        metadata: { fileRef: { kind: 'local', path: '/tmp/report.md' } },
      })
    ).toBe('/tmp/report.md');
    expect(
      resolveWatchablePreviewPath({
        content_type: 'markdown',
        metadata: { fileRef: { kind: 'upload', path: '/managed/report.md' } },
      })
    ).toBe('/managed/report.md');
  });

  it('does not watch project refs (directory monitor covers them), non-markdown or relative paths', () => {
    expect(
      resolveWatchablePreviewPath({
        content_type: 'markdown',
        metadata: { fileRef: { kind: 'project', pe_id: 'peA', relative_path: 'docs/a.md' } },
      })
    ).toBeNull();
    expect(
      resolveWatchablePreviewPath({
        content_type: 'code',
        metadata: { fileRef: { kind: 'local', path: '/tmp/a.ts' } },
      })
    ).toBeNull();
    expect(
      resolveWatchablePreviewPath({
        content_type: 'markdown',
        metadata: { fileRef: { kind: 'local', path: 'relative/a.md' } },
      })
    ).toBeNull();
  });
});

describe('useLocalPreviewFileWatch', () => {
  it('subscribes to the active path and reloads on a matching change', async () => {
    const onChanged = vi.fn();
    render(<Probe tabId='tab-a' path='/tmp/report.md' onChanged={onChanged} />);

    await waitFor(() => expect(subscribeMock).toHaveBeenCalledWith({ path: '/tmp/report.md' }));
    await act(async () => {
      fireChanged('watch-1');
    });

    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1), { timeout: 1500 });
  });

  it('skips the reload while the tab still has unsaved edits', async () => {
    const onChanged = vi.fn();
    render(<Probe tabId='tab-a' path='/tmp/report.md' shouldReload={() => false} onChanged={onChanged} />);

    await waitFor(() => expect(subscribeMock).toHaveBeenCalled());
    await act(async () => {
      fireChanged('watch-1');
    });
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(onChanged).not.toHaveBeenCalled();
  });

  it('ignores events from a watch id that is not the active one', async () => {
    const onChanged = vi.fn();
    render(<Probe tabId='tab-a' path='/tmp/report.md' onChanged={onChanged} />);

    await waitFor(() => expect(subscribeMock).toHaveBeenCalled());
    await act(async () => {
      fireChanged('someone-else');
    });
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(onChanged).not.toHaveBeenCalled();
  });

  it('unsubscribes the old path and subscribes the new one when the tab switches', async () => {
    const onChanged = vi.fn();
    const { rerender } = render(<Probe tabId='tab-a' path='/tmp/a.md' onChanged={onChanged} />);
    await waitFor(() => expect(subscribeMock).toHaveBeenCalledWith({ path: '/tmp/a.md' }));

    rerender(<Probe tabId='tab-b' path='/tmp/b.md' onChanged={onChanged} />);

    await waitFor(() => expect(unsubscribeMock).toHaveBeenCalledWith({ watchId: 'watch-1' }));
    await waitFor(() => expect(subscribeMock).toHaveBeenCalledWith({ path: '/tmp/b.md' }));
  });

  it('unsubscribes on unmount', async () => {
    const onChanged = vi.fn();
    const { unmount } = render(<Probe tabId='tab-a' path='/tmp/report.md' onChanged={onChanged} />);
    await waitFor(() => expect(subscribeMock).toHaveBeenCalled());

    unmount();

    expect(unsubscribeMock).toHaveBeenCalledWith({ watchId: 'watch-1' });
  });
});
