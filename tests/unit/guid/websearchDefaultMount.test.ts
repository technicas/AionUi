import { describe, expect, it } from 'vitest';
import { applyDefaultWebsearchMount } from '../../../packages/desktop/src/common/config/websearchDefaultMount';

const servers = [
  { id: 'mcp_websearch', name: 'aionui-websearch', enabled: true, builtin: false },
  { id: 'mcp_other', name: 'other', enabled: true, builtin: false },
];

describe('applyDefaultWebsearchMount', () => {
  it('adds the websearch id for aionrs when the switch is on', () => {
    expect(applyDefaultWebsearchMount([], { backend: 'aionrs', servers, switchOn: true })).toEqual(['mcp_websearch']);
  });

  it('keeps an existing explicit selection unchanged', () => {
    expect(applyDefaultWebsearchMount(['mcp_websearch'], { backend: 'aionrs', servers, switchOn: true })).toEqual([
      'mcp_websearch',
    ]);
    expect(applyDefaultWebsearchMount(['mcp_other'], { backend: 'aionrs', servers, switchOn: true })).toEqual([
      'mcp_other',
      'mcp_websearch',
    ]);
  });

  it('does not add it for claude', () => {
    expect(applyDefaultWebsearchMount([], { backend: 'claude', servers, switchOn: true })).toEqual([]);
  });

  it('does not add it when the switch is off', () => {
    expect(applyDefaultWebsearchMount([], { backend: 'aionrs', servers, switchOn: false })).toEqual([]);
  });

  it('leaves an undefined selection to the backend enabled-row fallback', () => {
    expect(applyDefaultWebsearchMount(undefined, { backend: 'aionrs', servers, switchOn: true })).toBeUndefined();
  });

  it('ignores a disabled or builtin websearch row', () => {
    const disabled = [{ id: 'mcp_websearch', name: 'aionui-websearch', enabled: false, builtin: false }];
    expect(applyDefaultWebsearchMount([], { backend: 'aionrs', servers: disabled, switchOn: true })).toEqual([]);
  });
});
