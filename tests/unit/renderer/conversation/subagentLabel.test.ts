import { describe, expect, it } from 'vitest';
import { parseSubagentLabel } from '@/renderer/pages/conversation/Messages/components/MessagePermission/subagentLabel';

describe('parseSubagentLabel', () => {
  it('parses the standard [subagent name] prefix and strips the trailing space', () => {
    expect(parseSubagentLabel('[subagent worker-a] Edit file x')).toEqual({ name: 'worker-a', body: 'Edit file x' });
  });

  it('keeps inner spaces in the name and trims surrounding whitespace', () => {
    expect(parseSubagentLabel('[subagent code reviewer] Run tests')).toEqual({
      name: 'code reviewer',
      body: 'Run tests',
    });
    expect(parseSubagentLabel('[subagent  a  ] x')).toEqual({ name: 'a', body: 'x' });
  });

  it('supports non-ASCII names', () => {
    expect(parseSubagentLabel('[subagent 子代理甲] 执行命令')).toEqual({ name: '子代理甲', body: '执行命令' });
  });

  it('parses only the leading prefix, not a nested one', () => {
    expect(parseSubagentLabel('[subagent a] [subagent b] x')).toEqual({ name: 'a', body: '[subagent b] x' });
  });

  it('allows an empty body with or without a trailing space', () => {
    expect(parseSubagentLabel('[subagent a]')).toEqual({ name: 'a', body: '' });
    expect(parseSubagentLabel('[subagent a] ')).toEqual({ name: 'a', body: '' });
  });

  it('tolerates a missing space after the closing bracket', () => {
    expect(parseSubagentLabel('[subagent a]b')).toEqual({ name: 'a', body: 'b' });
  });

  it('keeps long names intact so CSS decides on ellipsis', () => {
    const longName = 'n'.repeat(120);
    expect(parseSubagentLabel(`[subagent ${longName}] x`)).toEqual({ name: longName, body: 'x' });
  });

  it.each([
    '[subagent',
    '[subagent a',
    '[subagent ] x',
    '[subagent   ] x',
    '[subagentX] x',
    'Edit file x',
    '',
    undefined,
    null,
  ])('returns null for malformed or unprefixed input: %s', (input) => {
    expect(parseSubagentLabel(input)).toBeNull();
  });
});
