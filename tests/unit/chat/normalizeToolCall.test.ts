/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IMessageAcpToolCall, IMessageToolCall } from '@/common/chat/chatLib';
import { normalizeAcpToolCall, normalizeToolCall } from '@/common/chat/normalizeToolCall';
import { describe, expect, it } from 'vitest';

describe('normalizeAcpToolCall', () => {
  it('preserves generated image paths for grouped tool summaries', () => {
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

    const normalized = normalizeAcpToolCall(message);

    expect((normalized as { imagePath?: string } | undefined)?.imagePath).toBe(
      '/Users/test/.codex/generated_images/session/ig_test_image.png'
    );
  });
});

describe('normalizeToolCall label contract (REQ-035 Part 2 stage A)', () => {
  const baseToolCall = (extra: Record<string, unknown> = {}): IMessageToolCall =>
    ({
      id: 'msg-1',
      conversation_id: 'conv-1',
      type: 'tool_call',
      content: {
        call_id: 'call-1',
        name: 'Read service.rs',
        args: { file_path: 'src/service.rs' },
        status: 'completed',
        input: { file_path: 'src/service.rs' },
        output: 'ok',
        ...extra,
      },
    }) as IMessageToolCall;

  it('keeps the legacy output byte-for-byte when label/progress are absent', () => {
    const normalized = normalizeToolCall(baseToolCall());
    expect(normalized).toStrictEqual({
      key: 'call-1',
      name: 'Read service.rs',
      status: 'completed',
      description: undefined,
      input: JSON.stringify({ file_path: 'src/service.rs' }, null, 2),
      output: 'ok',
      imagePath: undefined,
    });
    expect(normalized && 'label' in normalized).toBe(false);
    expect(normalized && 'progress' in normalized).toBe(false);
  });

  it('preserves structured label and progress alongside legacy fields', () => {
    const label = { kind: 'read', detail: 'service.rs' };
    const progress = { kind: 'background_task', task_id: 't1' };
    const normalized = normalizeToolCall(baseToolCall({ label, progress }));
    expect(normalized?.name).toBe('Read service.rs');
    expect(normalized?.label).toEqual(label);
    expect(normalized?.progress).toEqual(progress);
  });
});
