import { describe, expect, it } from 'vitest'
import { buildBuiltinWebsearchServer } from '../../../packages/desktop/src/process/utils/builtinWebsearchServer'

describe('builtin websearch registration', () => {
  const scriptPath = 'C:/app/out/main/builtin-mcp-websearch.js'
  const server = buildBuiltinWebsearchServer(scriptPath)

  it('is a non-builtin, enabled stdio server run by node', () => {
    expect(server.name).toBe('aionui-websearch')
    expect(server.builtin).toBe(false)
    expect(server.enabled).toBe(true)
    expect(server.transport).toMatchObject({ type: 'stdio', command: 'node', args: [scriptPath] })
  })

  it('carries a portable original_json for the settings UI', () => {
    expect(server.original_json).toContain('aionui-websearch')
    expect(server.original_json).toContain('builtin-mcp-websearch.js')
  })
})
