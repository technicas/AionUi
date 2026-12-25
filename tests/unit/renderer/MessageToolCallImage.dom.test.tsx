/**
 * @license
 * Copyright 2026 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * 直连工具图片结果（AionCore `5c7c934a`）：`tool_call.image.path` 在 workspace 内渲染
 * 缩略图；workspace 外降级为文本路径，不挂 FilePreview（因此不会请求 image-base64）。
 *
 * Direct tool-result images: an in-workspace `tool_call.image.path` renders a thumbnail;
 * out-of-workspace paths degrade to text and never mount FilePreview, so no image request.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IMessageToolCall } from '@/common/chat/chatLib';
import { normalizeToolCall } from '@/common/chat/normalizeToolCall';

vi.mock('@/renderer/components/media/FilePreview', () => ({
  default: ({ path, workspace }: { path: string; workspace?: string }) => (
    <div data-testid='file-preview' data-workspace={workspace ?? ''}>
      {path}
    </div>
  ),
}));

vi.mock('@arco-design/web-react', () => ({
  Badge: () => <span data-testid='badge' />,
}));

vi.mock('@arco-design/web-react/icon', () => ({
  IconDown: () => null,
  IconRight: () => null,
}));

import MessageToolCall from '@/renderer/pages/conversation/Messages/components/MessageToolCall';
import { ConversationProvider } from '@/renderer/hooks/context/ConversationContext';

const buildMessage = (image?: IMessageToolCall['content']['image']): IMessageToolCall => ({
  id: 'msg-tool',
  msg_id: 'msg-tool',
  conversation_id: 'conv-1',
  type: 'tool_call',
  position: 'left',
  createdAt: Date.now(),
  content: {
    call_id: 'call-1',
    name: 'screenshot',
    args: {},
    status: 'completed',
    output: 'saved',
    image,
  },
});

const renderToolCall = (message: IMessageToolCall) =>
  render(
    <ConversationProvider value={{ conversationId: 'conv-1', workspace: '/workspace/demo', type: 'claude' }}>
      <MessageToolCall message={message} />
    </ConversationProvider>
  );

describe('MessageToolCall direct image result (P5-335)', () => {
  it('normalizes image.path into imagePath', () => {
    const normalized = normalizeToolCall(
      buildMessage({ path: '/workspace/demo/out.png', mime_type: 'image/png', source: 'tool' })
    );
    expect(normalized?.imagePath).toBe('/workspace/demo/out.png');
    expect(normalized?.imageSource).toBe('tool');
  });

  it('renders a thumbnail for an in-workspace image', () => {
    renderToolCall(buildMessage({ path: '/workspace/demo/out.png', mime_type: 'image/png', source: 'tool' }));

    const preview = screen.getByTestId('file-preview');
    expect(preview).toHaveTextContent('/workspace/demo/out.png');
    // P5-1624: the conversation workspace travels to FilePreview for the sandboxed read.
    expect(preview).toHaveAttribute('data-workspace', '/workspace/demo');
    expect(screen.queryByTestId('tool-call-image-path')).not.toBeInTheDocument();
  });

  it('renders a backend tool_result image outside the workspace and forwards the workspace (P5-1624)', () => {
    const managed = 'C:\\Users\\pyzn\\AppData\\Roaming\\AionUi\\aionui\\tool-images\\conv-1\\tool-1.png';
    renderToolCall(buildMessage({ path: managed, mime_type: 'image/png', source: 'tool_result' }));

    expect(screen.getByTestId('tool-call-image')).toBeInTheDocument();
    const preview = screen.getByTestId('file-preview');
    expect(preview).toHaveTextContent(managed);
    expect(preview).toHaveAttribute('data-workspace', '/workspace/demo');
    expect(screen.queryByTestId('tool-call-image-path')).not.toBeInTheDocument();
  });

  it('renders a tool_result image on another drive without rewriting its path (P5-1624)', () => {
    const managed = 'E:/managed/tool-images/conv-2/tool-2.png';
    renderToolCall(buildMessage({ path: managed, mime_type: 'image/png', source: 'tool_result' }));

    expect(screen.getByTestId('file-preview')).toHaveTextContent(managed);
    expect(screen.queryByTestId('tool-call-image-path')).not.toBeInTheDocument();
  });

  it('keeps legacy out-of-workspace images without a source as text (P5-1624)', () => {
    const managed = 'C:\\Users\\pyzn\\AppData\\Roaming\\AionUi\\aionui\\tool-images\\conv-1\\tool-1.png';
    renderToolCall(buildMessage({ path: managed, mime_type: 'image/png' }));

    expect(screen.queryByTestId('file-preview')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tool-call-image')).not.toBeInTheDocument();
    const path = screen.getByTestId('tool-call-image-path');
    expect(path).toHaveTextContent(managed);
    expect(path).toHaveAttribute('title', managed);
  });

  it('leaves cards without an image unchanged', () => {
    renderToolCall(buildMessage());

    expect(screen.queryByTestId('file-preview')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tool-call-image-path')).not.toBeInTheDocument();
    expect(screen.getByText('screenshot')).toBeInTheDocument();
  });

  it('degrades an out-of-workspace path to text without mounting FilePreview', () => {
    renderToolCall(buildMessage({ path: '/tmp/elsewhere/out.png', mime_type: 'image/png', source: 'tool' }));

    expect(screen.queryByTestId('file-preview')).not.toBeInTheDocument();
    const path = screen.getByTestId('tool-call-image-path');
    expect(path).toHaveTextContent('/tmp/elsewhere/out.png');
    expect(path).toHaveAttribute('title', '/tmp/elsewhere/out.png');
  });
});
