/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { IMessageAcpToolCall, IMessageToolCall, IMessageToolGroup } from '@/common/chat/chatLib';
import { normalizeAcpToolCall, normalizeToolCall, normalizeToolGroup } from '@/common/chat/normalizeToolCall';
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
      imageSource: undefined,
    });
    expect(normalized && 'label' in normalized).toBe(false);
    expect(normalized && 'progress' in normalized).toBe(false);
  });

  it('exposes the backend image source alongside imagePath (P5-1624 / BUG-218)', () => {
    const managed = 'C:\\Users\\pyzn\\AppData\\Roaming\\AionUi\\aionui\\tool-images\\conv-1\\tool-1.png';
    const withSource = normalizeToolCall(
      baseToolCall({ image: { path: managed, mime_type: 'image/png', source: 'tool_result' } })
    );
    expect(withSource?.imagePath).toBe(managed);
    expect(withSource?.imageSource).toBe('tool_result');

    // Legacy messages: no image, or an image without a source → undefined (rendering unchanged).
    const withoutSource = normalizeToolCall(baseToolCall({ image: { path: '/abs/tool.png', mime_type: 'image/png' } }));
    expect(withoutSource?.imagePath).toBe('/abs/tool.png');
    expect(withoutSource?.imageSource).toBeUndefined();
    expect(normalizeToolCall(baseToolCall())?.imageSource).toBeUndefined();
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

describe('normalizeToolGroup progress contract (REQ-035 Part 2 stage B)', () => {
  const groupMessage = (entries: Record<string, unknown>[]) =>
    ({
      id: 'group-1',
      conversation_id: 'conv-1',
      type: 'tool_group',
      content: entries,
    }) as unknown as IMessageToolGroup;

  it('keeps legacy output when progress is absent', () => {
    const normalized = normalizeToolGroup(
      groupMessage([
        {
          call_id: 'c1',
          name: 'run:A',
          description: '[P1 Run] · opus-4-8 · 2.0k tok',
          render_output_as_markdown: false,
          status: 'Success',
        },
      ])
    );
    expect(normalized).toStrictEqual([
      {
        key: 'c1',
        name: 'run:A',
        status: 'completed',
        description: '[P1 Run] · opus-4-8 · 2.0k tok',
        input: '[P1 Run] · opus-4-8 · 2.0k tok',
        output: undefined,
      },
    ]);
    expect('groupEntryProgress' in normalized[0]).toBe(false);
  });

  it('preserves structured progress on tool_group entries', () => {
    const progress = {
      phase_index: 1,
      phase_title: 'Run',
      model: 'opus-4-8',
      done: true,
      tokens: 2000,
    };
    const normalized = normalizeToolGroup(
      groupMessage([
        {
          call_id: 'c2',
          name: 'run:A',
          description: 'legacy description',
          progress,
          render_output_as_markdown: false,
          status: 'Success',
        },
      ])
    );
    expect(normalized[0].description).toBe('legacy description');
    expect(normalized[0].groupEntryProgress).toEqual(progress);
  });
});
