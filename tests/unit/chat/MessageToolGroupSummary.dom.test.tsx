/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IMessageAcpToolCall, IMessageToolCall } from '@/common/chat/chatLib';
import MessageToolGroupSummary from '@/renderer/pages/conversation/Messages/components/MessageToolGroupSummary';

const mockDownloadFileFromPath = vi.fn().mockResolvedValue(undefined);
const mockMessageSuccess = vi.fn();
const mockMessageError = vi.fn();

vi.mock('@/renderer/components/media/LocalImageView', () => ({
  __esModule: true,
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    <img src={src} alt={alt} className={className} data-testid='local-image' />
  ),
}));

vi.mock('@/renderer/utils/file/download', () => ({
  downloadFileFromPath: (...args: unknown[]) => mockDownloadFileFromPath(...args),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
}));

vi.mock('@arco-design/web-react', async () => {
  const actual = await vi.importActual<typeof import('@arco-design/web-react')>('@arco-design/web-react');

  return {
    ...actual,
    Message: {
      useMessage: () => [{ success: mockMessageSuccess, error: mockMessageError }, null],
    },
  };
});

describe('MessageToolGroupSummary ACP image output', () => {
  beforeEach(() => {
    mockDownloadFileFromPath.mockReset();
    mockDownloadFileFromPath.mockResolvedValue(undefined);
    mockMessageSuccess.mockClear();
    mockMessageError.mockClear();
  });

  it('renders generated image preview when an ACP image tool call is expanded', () => {
    const message: IMessageAcpToolCall = {
      id: 'ig_test_image',
      conversation_id: 'conv-1',
      type: 'acp_tool_call',
      content: {
        sessionId: 'sess-1',
        update: {
          sessionUpdate: 'tool_call_update',
          tool_call_id: 'ig_test_image',
          status: 'completed',
          title: 'Image generation',
          kind: 'execute',
          raw_output: {
            image: {
              path: '/Users/test/.codex/generated_images/session/ig_test_image.png',
            },
          },
          content: [
            {
              type: 'content',
              content: {
                type: 'text',
                text: 'Revised prompt: 一张小猫照片',
              },
            },
          ],
        },
      },
    };

    render(<MessageToolGroupSummary messages={[message]} />);
    fireEvent.click(screen.getByText('View Steps · 1'));

    const image = screen.getByTestId('local-image');
    expect(image).toHaveAttribute('src', '/Users/test/.codex/generated_images/session/ig_test_image.png');
    expect(image).toHaveAttribute('alt', 'ig_test_image.png');
  });

  it('downloads the generated image from its local path', () => {
    const imagePath = '/Users/test/.codex/generated_images/session/ig_test_image.png';
    const message: IMessageAcpToolCall = {
      id: 'ig_test_image',
      conversation_id: 'conv-1',
      type: 'acp_tool_call',
      content: {
        sessionId: 'sess-1',
        update: {
          sessionUpdate: 'tool_call_update',
          tool_call_id: 'ig_test_image',
          status: 'completed',
          title: 'Image generation',
          kind: 'execute',
          raw_output: {
            image: {
              path: imagePath,
            },
          },
        },
      },
    };

    render(<MessageToolGroupSummary messages={[message]} />);
    fireEvent.click(screen.getByText('View Steps · 1'));
    fireEvent.click(screen.getByLabelText('acp.image.download_aria'));

    expect(mockDownloadFileFromPath).toHaveBeenCalledWith(imagePath, 'ig_test_image.png');
  });

  it('shows an error when generated image download fails', async () => {
    const imagePath = '/Users/test/.codex/generated_images/session/ig_test_image.png';
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockDownloadFileFromPath.mockRejectedValueOnce(new Error('denied'));
    const message: IMessageAcpToolCall = {
      id: 'ig_test_image',
      conversation_id: 'conv-1',
      type: 'acp_tool_call',
      content: {
        sessionId: 'sess-1',
        update: {
          sessionUpdate: 'tool_call_update',
          tool_call_id: 'ig_test_image',
          status: 'completed',
          title: 'Image generation',
          kind: 'execute',
          raw_output: {
            image: {
              path: imagePath,
            },
          },
        },
      },
    };

    render(<MessageToolGroupSummary messages={[message]} />);
    fireEvent.click(screen.getByText('View Steps · 1'));
    fireEvent.click(screen.getByLabelText('acp.image.download_aria'));

    await waitFor(() => {
      expect(mockMessageError).toHaveBeenCalledWith('acp.image.download_error');
    });
    expect(consoleError).toHaveBeenCalledWith('[MessageToolGroupSummary] Failed to download image:', expect.any(Error));
    expect(mockMessageSuccess).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('uses i18n keys for the image download control', () => {
    const message: IMessageAcpToolCall = {
      id: 'ig_test_image',
      conversation_id: 'conv-1',
      type: 'acp_tool_call',
      content: {
        sessionId: 'sess-1',
        update: {
          sessionUpdate: 'tool_call_update',
          tool_call_id: 'ig_test_image',
          status: 'completed',
          title: 'Image generation',
          kind: 'execute',
          raw_output: {
            image: {
              path: '/Users/test/.codex/generated_images/session/ig_test_image.png',
            },
          },
        },
      },
    };

    render(<MessageToolGroupSummary messages={[message]} />);
    fireEvent.click(screen.getByText('View Steps · 1'));

    expect(screen.getByLabelText('acp.image.download_aria')).toBeInTheDocument();
  });

  it('does not render image controls for tool calls without image output', () => {
    const message: IMessageToolCall = {
      id: 'tool-1',
      conversation_id: 'conv-1',
      type: 'tool_call',
      content: {
        call_id: 'tool-1',
        name: 'Shell Command',
        args: {},
        status: 'completed',
      },
    };

    render(<MessageToolGroupSummary messages={[message]} />);
    fireEvent.click(screen.getByText('View Steps · 1'));

    expect(screen.queryByTestId('local-image')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('acp.image.download_aria')).not.toBeInTheDocument();
  });
});

describe('REQ-044 aionrs background task classic row', () => {
  const backgroundCard = (status: string, elapsedMs: number, clock: string): IMessageToolCall => ({
    id: 'aionrs-tu-1',
    msg_id: 'turn-msg-1',
    conversation_id: 'conv-1',
    type: 'tool_call',
    position: 'left',
    created_at: 1,
    content: {
      call_id: 'aionrs-tu-1',
      name: 'ExecCommand',
      args: { cmd: 'npm run dev', run_in_background: true },
      status,
      output: 'Command running in background with ID: bg7k2m\nStatus: running',
      description: `npm run dev · bg task bg7k2m · ${clock}`,
      progress: {
        kind: 'background_task',
        task_kind: 'bg_task',
        task_id: 'bg7k2m',
        description: 'npm run dev',
        elapsed_ms: elapsedMs,
      },
    },
  });

  it.each([
    ['running', '00:05', 5000],
    ['completed', '00:09', 9000],
    ['error', '00:11', 11000],
    ['canceled', '00:13', 13000],
  ] as const)('renders the localized background_task headline for %s', (status, clock, elapsedMs) => {
    render(<MessageToolGroupSummary messages={[backgroundCard(status, elapsedMs, clock)]} />);
    // A running tool call opens the summary body by default; finished ones are collapsed.
    if (!screen.queryByText('ExecCommand')) fireEvent.click(screen.getByText('View Steps · 1'));

    expect(screen.getByText('ExecCommand')).toBeInTheDocument();
    expect(screen.getByText(`npm run dev · bg task bg7k2m · ${clock}`)).toBeInTheDocument();
  });

  it('renders a terminal progress note exactly once (BUG-210)', () => {
    const message: IMessageToolCall = {
      ...backgroundCard('error', 9000, '00:09'),
      content: {
        ...backgroundCard('error', 9000, '00:09').content,
        description: 'npm run dev · bg task bg7k2m · 00:09 · exit code 2',
        progress: {
          kind: 'background_task',
          task_kind: 'bg_task',
          task_id: 'bg7k2m',
          description: 'npm run dev',
          elapsed_ms: 9000,
          note: 'exit code 2',
        },
      },
    };
    render(<MessageToolGroupSummary messages={[message]} />);
    if (!screen.queryByText('ExecCommand')) fireEvent.click(screen.getByText('View Steps · 1'));

    expect(screen.getAllByText(/exit code 2/)).toHaveLength(1);
    expect(screen.getByText('npm run dev · bg task bg7k2m · 00:09 · exit code 2')).toBeInTheDocument();
  });

  it('shows the launching output in the expanded detail', () => {
    render(<MessageToolGroupSummary messages={[backgroundCard('completed', 5000, '00:05')]} />);
    if (!screen.queryByText('ExecCommand')) fireEvent.click(screen.getByText('View Steps · 1'));
    fireEvent.click(screen.getByText('ExecCommand'));
    expect(screen.getByText(/Command running in background with ID: bg7k2m/)).toBeInTheDocument();
  });
});
