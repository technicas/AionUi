import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import type { IMessageAcpToolCall } from '@/common/chat/chatLib';
import { normalizeAcpToolCall } from '@/common/chat/normalizeToolCall';

const acpMessage = (kind: string, rawInput: Record<string, unknown>): unknown => ({
  id: 'message-loc',
  conversation_id: 'conversation-1',
  type: 'acp_tool_call',
  content: {
    update: {
      sessionUpdate: 'tool_call_update',
      tool_call_id: 'tool-loc',
      status: 'completed',
      title: 'rg',
      kind,
      raw_input: rawInput,
    },
  },
});

describe('normalizeToolCall', () => {
  it('normalizes compact snake_case acp tool calls from history responses', () => {
    const result = normalizeAcpToolCall({
      id: 'message-1',
      conversation_id: 'conversation-1',
      type: 'acp_tool_call',
      content: {
        _compact: {
          truncated: true,
          original_size: 90000,
          preview_chars: 4096,
        },
        update: {
          session_update: 'tool_call',
          tool_call_id: 'tool-1',
          status: 'completed',
          title: 'rg',
          kind: 'search',
          raw_input: { pattern: 'needle', path: '.' },
          content: [{ type: 'content', content: { type: 'text', text: 'preview' } }],
        },
      },
    } as unknown as IMessageAcpToolCall);

    expect(result).toMatchObject({
      key: 'tool-1',
      name: 'rg',
      status: 'completed',
      description: '"needle" in .',
      output: 'preview',
      truncated: true,
      messageId: 'message-1',
      conversationId: 'conversation-1',
    });
  });

  it('ignores malformed ACP content items in compact history output', () => {
    const result = normalizeAcpToolCall({
      id: 'message-2',
      conversation_id: 'conversation-1',
      type: 'acp_tool_call',
      content: {
        update: {
          session_update: 'tool_call',
          tool_call_id: 'tool-2',
          status: 'completed',
          title: 'Edit file',
          kind: 'edit',
          content: [null, 'invalid', { type: 'diff', path: '/workspace/file.ts', old_text: 'old', new_text: 'new' }],
        },
      },
    } as unknown as IMessageAcpToolCall);

    expect(result?.output).toBe('[diff] /workspace/file.ts');
  });
});

describe('normalizeAcpToolCall localized param summary (REQ-035 stage C)', () => {
  const t = ((key: string, options?: { target?: string; defaultValue?: string }) => {
    if (key === 'acp.toolCall.in' && options?.target) return `在 ${options.target} 中`;
    return options?.defaultValue ?? key;
  }) as unknown as TFunction;

  it('localizes the in-target phrase for search and glob when t is supplied', () => {
    const search = normalizeAcpToolCall(acpMessage('search', { pattern: 'needle', path: '.' }) as never, t);
    expect(search?.description).toBe('"needle" 在 . 中');
    const glob = normalizeAcpToolCall(acpMessage('glob', { pattern: '*.ts', path: 'src' }) as never, t);
    expect(glob?.description).toBe('*.ts 在 src 中');
    const grepGlob = normalizeAcpToolCall(acpMessage('grep', { pattern: 'x', glob: '*.md' }) as never, t);
    expect(grepGlob?.description).toBe('"x" 在 *.md 中');
  });

  it('keeps the legacy English phrase when no translator is supplied', () => {
    const legacy = normalizeAcpToolCall(acpMessage('search', { pattern: 'needle', path: '.' }) as never);
    expect(legacy?.description).toBe('"needle" in .');
  });
});
