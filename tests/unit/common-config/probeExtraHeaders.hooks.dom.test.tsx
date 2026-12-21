/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SWRConfig } from 'swr';
import useModeModeList from '@/renderer/hooks/agent/useModeModeList';
import useProtocolDetection from '@/renderer/hooks/system/useProtocolDetection';

const ipc = vi.hoisted(() => ({
  fetchModelList: vi.fn(),
  detectProtocol: vi.fn(),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    mode: {
      fetchModelList: { invoke: ipc.fetchModelList },
      detectProtocol: { invoke: ipc.detectProtocol },
    },
  },
}));

type ModelListProps = {
  platform: string;
  base_url?: string;
  api_key?: string;
  extra_headers?: Record<string, string>;
};

const ModelListHarness: React.FC<ModelListProps> = ({ platform, base_url, api_key, extra_headers }) => {
  const { data } = useModeModeList(platform, base_url, api_key, true, undefined, extra_headers);
  return <div data-testid='models'>{data?.models.map((m) => m.value).join(',') ?? ''}</div>;
};

const renderModelList = (props: ModelListProps) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
      <ModelListHarness {...props} />
    </SWRConfig>
  );

const ProtocolHarness: React.FC<{ extra_headers?: Record<string, string> }> = ({ extra_headers }) => {
  const { detect } = useProtocolDetection('', '', { autoDetect: false, extra_headers });
  return (
    <button type='button' onClick={() => void detect('https://api.example.com/v1', 'test-key')}>
      detect
    </button>
  );
};

const lastFetchPayload = () => ipc.fetchModelList.mock.calls.at(-1)?.[0] as Record<string, unknown>;
const lastDetectPayload = () => ipc.detectProtocol.mock.calls.at(-1)?.[0] as Record<string, unknown>;

beforeEach(() => {
  vi.clearAllMocks();
  ipc.fetchModelList.mockResolvedValue({ models: ['model-a'] });
  ipc.detectProtocol.mockResolvedValue({ success: true, protocol: 'openai', confidence: 100 });
});

afterEach(() => {
  cleanup();
});

describe('useModeModeList extra_headers forwarding', () => {
  it('includes extra_headers in the fetch-models payload when provided', async () => {
    renderModelList({
      platform: 'custom',
      base_url: 'https://api.example.com/v1',
      api_key: 'test-key',
      extra_headers: { 'x-tenant': 'acme' },
    });
    await waitFor(() =>
      expect(ipc.fetchModelList).toHaveBeenCalledWith(
        expect.objectContaining({
          platform: 'custom',
          base_url: 'https://api.example.com/v1',
          api_key: 'test-key',
          extra_headers: { 'x-tenant': 'acme' },
        })
      )
    );
  });

  it('omits extra_headers when not provided or empty', async () => {
    renderModelList({ platform: 'custom', base_url: 'https://api.example.com/v1', api_key: 'test-key' });
    await waitFor(() => expect(ipc.fetchModelList).toHaveBeenCalled());
    expect('extra_headers' in lastFetchPayload()).toBe(false);
    cleanup();

    vi.clearAllMocks();
    ipc.fetchModelList.mockResolvedValue({ models: ['model-a'] });
    renderModelList({
      platform: 'custom',
      base_url: 'https://api.example.com/v1',
      api_key: 'test-key',
      extra_headers: {},
    });
    await waitFor(() => expect(ipc.fetchModelList).toHaveBeenCalled());
    expect('extra_headers' in lastFetchPayload()).toBe(false);
  });

  it('never forwards extra_headers for platforms that do not support them', async () => {
    renderModelList({
      platform: 'gemini-vertex-ai',
      base_url: 'https://example.googleapis.com',
      api_key: 'test-key',
      extra_headers: { 'x-tenant': 'acme' },
    });
    await waitFor(() => expect(ipc.fetchModelList).toHaveBeenCalled());
    expect('extra_headers' in lastFetchPayload()).toBe(false);
  });
});

describe('useProtocolDetection extra_headers forwarding', () => {
  it('includes extra_headers in the detect-protocol payload when provided', async () => {
    render(<ProtocolHarness extra_headers={{ 'x-tenant': 'acme' }} />);
    fireEvent.click(screen.getByRole('button', { name: 'detect' }));
    await waitFor(() =>
      expect(ipc.detectProtocol).toHaveBeenCalledWith(
        expect.objectContaining({
          base_url: 'https://api.example.com/v1',
          api_key: 'test-key',
          extra_headers: { 'x-tenant': 'acme' },
        })
      )
    );
  });

  it('omits extra_headers when not provided or empty', async () => {
    render(<ProtocolHarness />);
    fireEvent.click(screen.getByRole('button', { name: 'detect' }));
    await waitFor(() => expect(ipc.detectProtocol).toHaveBeenCalled());
    expect('extra_headers' in lastDetectPayload()).toBe(false);
    cleanup();

    vi.clearAllMocks();
    ipc.detectProtocol.mockResolvedValue({ success: true, protocol: 'openai', confidence: 100 });
    render(<ProtocolHarness extra_headers={{}} />);
    fireEvent.click(screen.getByRole('button', { name: 'detect' }));
    await waitFor(() => expect(ipc.detectProtocol).toHaveBeenCalled());
    expect('extra_headers' in lastDetectPayload()).toBe(false);
  });
});
