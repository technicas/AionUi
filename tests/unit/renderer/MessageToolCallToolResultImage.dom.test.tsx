/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * P5-1624 / BUG-218: end-to-end rendering of a direct tool-result image through the real
 * FilePreview. A backend-tagged `source: 'tool_result'` image (e.g. persisted in the managed
 * fallback dir outside a read-only workspace) must mount FilePreview and request
 * `/api/fs/image-base64` with the conversation workspace; other out-of-workspace paths must
 * stay text-only and never request image data.
 */

import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageToolCall } from '@/common/chat/chatLib';

const fsMocks = vi.hoisted(() => ({
  getFileMetadata: vi.fn(),
  getImageBase64: vi.fn(),
}));

vi.mock('@/common', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/common')>();
  return {
    ...actual,
    ipcBridge: {
      ...actual.ipcBridge,
      fs: {
        ...actual.ipcBridge.fs,
        getFileMetadata: { invoke: (...args: unknown[]) => fsMocks.getFileMetadata(...args) },
        getImageBase64: { invoke: (...args: unknown[]) => fsMocks.getImageBase64(...args) },
      },
    },
  };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? _key,
    i18n: { language: 'en-US' },
  }),
}));

import MessageToolCall from '@/renderer/pages/conversation/Messages/components/MessageToolCall';
import { ConversationProvider } from '@/renderer/hooks/context/ConversationContext';

const DATA_URL = 'data:image/png;base64,AAAA';
const WORKSPACE = '/workspace/demo';
const MANAGED_WINDOWS = 'C:\\Users\\pyzn\\AppData\\Roaming\\AionUi\\aionui\\tool-images\\conv-1\\tool-1.png';
const MANAGED_OTHER_DRIVE = 'E:/managed/tool-images/conv-2/tool-2.png';

const buildMessage = (image?: IMessageToolCall['content']['image']): IMessageToolCall => ({
  id: 'msg-tool',
  msg_id: 'msg-tool',
  conversation_id: 'conv-1',
  type: 'tool_call',
  position: 'left',
  createdAt: Date.now(),
  content: {
    call_id: 'call-1',
    name: 'Read screenshot.png',
    args: {},
    status: 'completed',
    output: 'saved',
    image,
  },
});

const renderToolCall = (message: IMessageToolCall) =>
  render(
    <ConversationProvider value={{ conversationId: 'conv-1', workspace: WORKSPACE, type: 'claude' }}>
      <MessageToolCall message={message} />
    </ConversationProvider>
  );

describe('MessageToolCall tool_result image with the real FilePreview (P5-1624 / BUG-218)', () => {
  beforeEach(() => {
    fsMocks.getFileMetadata.mockReset().mockResolvedValue({ size: 2048 });
    fsMocks.getImageBase64.mockReset().mockResolvedValue(DATA_URL);
    // Force FilePreview's immediate-load branch (no lazy intersection observer in jsdom).
    vi.stubGlobal('IntersectionObserver', undefined);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders a tool_result image stored outside the workspace and requests it with the workspace', async () => {
    renderToolCall(buildMessage({ path: MANAGED_WINDOWS, mime_type: 'image/png', source: 'tool_result' }));

    expect(screen.getByTestId('tool-call-image')).toBeInTheDocument();
    expect(screen.queryByTestId('tool-call-image-path')).not.toBeInTheDocument();
    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(1));
    expect(fsMocks.getImageBase64.mock.calls[0][0]).toStrictEqual({ path: MANAGED_WINDOWS, workspace: WORKSPACE });
  });

  it('keeps a tool_result image on another drive verbatim in the request payload', async () => {
    renderToolCall(buildMessage({ path: MANAGED_OTHER_DRIVE, mime_type: 'image/png', source: 'tool_result' }));

    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(1));
    expect(fsMocks.getImageBase64.mock.calls[0][0]).toStrictEqual({ path: MANAGED_OTHER_DRIVE, workspace: WORKSPACE });
  });

  it('requests an in-workspace image with the workspace too', async () => {
    renderToolCall(buildMessage({ path: `${WORKSPACE}/out.png`, mime_type: 'image/png', source: 'tool' }));

    expect(screen.getByTestId('tool-call-image')).toBeInTheDocument();
    await waitFor(() => expect(fsMocks.getImageBase64).toHaveBeenCalledTimes(1));
    expect(fsMocks.getImageBase64.mock.calls[0][0]).toStrictEqual({
      path: `${WORKSPACE}/out.png`,
      workspace: WORKSPACE,
    });
  });

  it('degrades non-tool_result out-of-workspace images to text and never requests image data', async () => {
    renderToolCall(buildMessage({ path: '/tmp/elsewhere/out.png', mime_type: 'image/png', source: 'tool' }));

    expect(screen.queryByTestId('tool-call-image')).not.toBeInTheDocument();
    expect(screen.queryByTestId('file-preview')).not.toBeInTheDocument();
    expect(screen.getByTestId('tool-call-image-path')).toHaveTextContent('/tmp/elsewhere/out.png');
    await waitFor(() => expect(fsMocks.getFileMetadata).not.toHaveBeenCalled());
    expect(fsMocks.getImageBase64).not.toHaveBeenCalled();
  });

  it('keeps legacy out-of-workspace images without a source on the text path', async () => {
    renderToolCall(buildMessage({ path: MANAGED_WINDOWS, mime_type: 'image/png' }));

    expect(screen.queryByTestId('tool-call-image')).not.toBeInTheDocument();
    expect(screen.getByTestId('tool-call-image-path')).toHaveTextContent(MANAGED_WINDOWS);
    await waitFor(() => expect(fsMocks.getFileMetadata).not.toHaveBeenCalled());
    expect(fsMocks.getImageBase64).not.toHaveBeenCalled();
  });
});
