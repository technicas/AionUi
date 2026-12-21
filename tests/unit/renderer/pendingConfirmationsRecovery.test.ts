import type { IConfirmation, TMessage } from '@/common/chat/chatLib';
import { describe, expect, it } from 'vitest';
import {
  buildPendingConfirmationMessage,
  expireElicitationMessage,
  hasPermissionMessageForCallId,
  removePermissionMessage,
} from '@/renderer/pages/conversation/Messages/usePendingConfirmationsRecovery';

const confirmation: IConfirmation<string> = {
  id: 'tool-1',
  call_id: 'tool-1',
  title: 'Write file',
  description: 'Write /tmp/current_time.txt',
  command_type: 'edit',
  options: [{ label: 'Allow', value: 'allow_once' }],
};

describe('pending confirmations recovery', () => {
  it('builds a permission message with stable msg_id from confirmation id', () => {
    const message = buildPendingConfirmationMessage('conv-1', confirmation);

    expect(message.type).toBe('permission');
    expect(message.conversation_id).toBe('conv-1');
    expect(message.msg_id).toBe('confirmation:tool-1');
    expect(message.content.call_id).toBe('tool-1');
  });

  it('detects existing permission messages by call_id', () => {
    const list = [buildPendingConfirmationMessage('conv-1', confirmation)];

    expect(hasPermissionMessageForCallId(list, 'tool-1')).toBe(true);
    expect(hasPermissionMessageForCallId(list, 'tool-2')).toBe(false);
  });

  it('removes recovered permission messages by confirmation id or call_id', () => {
    const list = [
      buildPendingConfirmationMessage('conv-1', confirmation),
      { id: 'text-1', type: 'text', conversation_id: 'conv-1', content: { content: 'hello' } },
    ] as TMessage[];

    const result = removePermissionMessage(list, { id: 'tool-1', call_id: 'tool-1' });

    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('text');
  });

  it('rebuilds a plan approval card from confirmation.plan (before questions)', () => {
    const planConfirmation: IConfirmation<string> = {
      ...confirmation,
      id: 'plan-1',
      call_id: 'plan-1',
      action: 'PlanApproval',
      title: 'ExitPlanMode',
      description: '# Plan',
      plan: { plan: '# Plan\n\n- step 1', plan_path: '.aionrs/plans/s1.md' },
      questions: [{ question: 'ignored when plan exists', options: [] }],
    };

    const message = buildPendingConfirmationMessage('conv-1', planConfirmation);

    expect(message.type).toBe('plan_approval');
    expect(message.msg_id).toBe('confirmation:plan-1');
    if (message.type !== 'plan_approval') throw new Error('expected plan_approval');
    expect(message.content).toEqual({
      session_id: 'conv-1',
      request_id: 'plan-1',
      plan: '# Plan\n\n- step 1',
      plan_path: '.aionrs/plans/s1.md',
    });
  });

  it('omits plan_path when the confirmation does not carry one', () => {
    const message = buildPendingConfirmationMessage('conv-1', {
      ...confirmation,
      id: 'plan-2',
      call_id: 'plan-2',
      plan: { plan: '# Only plan' },
    });

    expect(message.type).toBe('plan_approval');
    if (message.type !== 'plan_approval') throw new Error('expected plan_approval');
    expect(message.content).not.toHaveProperty('plan_path');
  });

  it('rebuilds an elicitation card from confirmation.elicitation with call_id as request_id', () => {
    const elicitationConfirmation: IConfirmation<string> = {
      ...confirmation,
      id: 'elicit-1',
      call_id: 'elicit-1',
      action: 'Elicitation',
      title: 'MCP elicitation',
      description: 'Allow CUA to control Notepad?',
      elicitation: {
        server: 'aionui-cua',
        message: 'Allow CUA to control Notepad?',
        requested_schema: { type: 'object', properties: { allow: { type: 'boolean' } } },
      },
    };
    const message = buildPendingConfirmationMessage('conv-1', elicitationConfirmation);
    expect(message.type).toBe('elicitation');
    expect(message.msg_id).toBe('confirmation:elicit-1');
    if (message.type !== 'elicitation') throw new Error('expected elicitation');
    expect(message.content).toEqual({
      session_id: 'conv-1',
      request_id: 'elicit-1',
      server: 'aionui-cua',
      message: 'Allow CUA to control Notepad?',
      requested_schema: { type: 'object', properties: { allow: { type: 'boolean' } } },
    });
    expect(hasPermissionMessageForCallId([message], 'elicit-1')).toBe(true);
    expect(hasPermissionMessageForCallId([message], 'other')).toBe(false);
  });

  it('tolerates a partial confirmation.elicitation payload (missing schema/server)', () => {
    const message = buildPendingConfirmationMessage('conv-1', {
      ...confirmation,
      id: 'elicit-2',
      call_id: 'elicit-2',
      elicitation: {},
    });
    if (message.type !== 'elicitation') throw new Error('expected elicitation');
    expect(message.content).toMatchObject({
      session_id: 'conv-1',
      request_id: 'elicit-2',
      server: '',
      message: '',
      requested_schema: {},
    });
  });

  it('marks a recovered elicitation expired instead of removing it on confirmation.remove', () => {
    const elicitationMessage = buildPendingConfirmationMessage('conv-1', {
      ...confirmation,
      id: 'elicit-3',
      call_id: 'elicit-3',
      elicitation: { server: 'srv', message: 'hi', requested_schema: {} },
    });
    const list = [
      elicitationMessage,
      { id: 'text-1', type: 'text', conversation_id: 'conv-1', content: { content: 'hi' } },
    ] as TMessage[];

    const afterRemove = removePermissionMessage(list, { id: 'elicit-3', call_id: 'elicit-3' });
    expect(afterRemove).toHaveLength(2);
    const expired = expireElicitationMessage(afterRemove, 'elicit-3');
    expect(expired).toHaveLength(2);
    const card = expired.find((message) => message.type === 'elicitation');
    expect(card?.type === 'elicitation' ? card.content.expired : undefined).toBe(true);
    expect(card?.type === 'elicitation' ? card.content.message : undefined).toBe('hi');
    expect(expireElicitationMessage(expired, 'unknown')).toBe(expired);
  });

  it('detects and removes recovered plan approval cards by request_id', () => {
    const planMessage = buildPendingConfirmationMessage('conv-1', {
      ...confirmation,
      id: 'plan-3',
      call_id: 'plan-3',
      plan: { plan: '# Plan 3' },
    });
    const list = [
      planMessage,
      { id: 'text-1', type: 'text', conversation_id: 'conv-1', content: { content: 'hi' } },
    ] as TMessage[];

    expect(hasPermissionMessageForCallId(list, 'plan-3')).toBe(true);
    expect(hasPermissionMessageForCallId(list, 'other')).toBe(false);
    const removed = removePermissionMessage(list, { id: 'plan-3', call_id: 'plan-3' });
    expect(removed).toHaveLength(1);
    expect(removed[0].type).toBe('text');
  });
});
