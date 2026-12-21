import { describe, expect, it } from 'vitest';
import { applyDefaultCuaMount } from '../../../packages/desktop/src/common/config/cuaDefaultMount';

const servers = [
  { id: 'mcp_cua', name: 'aionui-cua', enabled: true, builtin: false },
  { id: 'mcp_other', name: 'other', enabled: true, builtin: false },
];

describe('applyDefaultCuaMount', () => {
  it('adds the CUA id for aionrs and ACP/Session backends when the switch is on', () => {
    expect(applyDefaultCuaMount([], { backend: 'aionrs', servers, switchOn: true })).toEqual(['mcp_cua']);
    expect(applyDefaultCuaMount([], { backend: 'claude', servers, switchOn: true })).toEqual(['mcp_cua']);
    expect(applyDefaultCuaMount([], { backend: 'codex', servers, switchOn: true })).toEqual(['mcp_cua']);
  });

  it('keeps an existing explicit selection and does not duplicate', () => {
    expect(applyDefaultCuaMount(['mcp_other'], { backend: 'aionrs', servers, switchOn: true })).toEqual([
      'mcp_other',
      'mcp_cua',
    ]);
    expect(applyDefaultCuaMount(['mcp_cua'], { backend: 'aionrs', servers, switchOn: true })).toEqual(['mcp_cua']);
  });

  it('does nothing when the switch is off', () => {
    expect(applyDefaultCuaMount([], { backend: 'aionrs', servers, switchOn: false })).toEqual([]);
  });

  it('leaves an undefined selection to the backend enabled-row fallback', () => {
    expect(applyDefaultCuaMount(undefined, { backend: 'aionrs', servers, switchOn: true })).toBeUndefined();
  });

  it('skips assistant fixed MCP lists and team/empty backends', () => {
    expect(
      applyDefaultCuaMount(['mcp_other'], {
        backend: 'aionrs',
        servers,
        switchOn: true,
        assistantMcpMode: 'fixed',
      })
    ).toEqual(['mcp_other']);
    expect(applyDefaultCuaMount([], { backend: 'aionrs', servers, switchOn: true, assistantMcpMode: 'auto' })).toEqual([
      'mcp_cua',
    ]);
    expect(applyDefaultCuaMount([], { backend: 'team', servers, switchOn: true })).toEqual([]);
    expect(applyDefaultCuaMount([], { backend: '', servers, switchOn: true })).toEqual([]);
  });

  it('ignores a disabled or builtin CUA row', () => {
    const disabled = [{ id: 'mcp_cua', name: 'aionui-cua', enabled: false, builtin: false }];
    expect(applyDefaultCuaMount([], { backend: 'aionrs', servers: disabled, switchOn: true })).toEqual([]);
    const builtin = [{ id: 'mcp_cua', name: 'aionui-cua', enabled: true, builtin: true }];
    expect(applyDefaultCuaMount([], { backend: 'aionrs', servers: builtin, switchOn: true })).toEqual([]);
  });
});
