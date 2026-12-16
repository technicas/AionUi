/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, vi } from 'vitest';
import { ipcBridge } from '@/common';

describe('turn activity history reads (M6)', () => {
  it('treats a 404 from the phase-1 history route as silent (no console.error)', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const debugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: false, code: 'NOT_FOUND', message: 'not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    );
    try {
      await expect(
        ipcBridge.conversation.listTurnActivities.invoke({ conversation_id: 'conv-1', limit: 20 })
      ).rejects.toMatchObject({ status: 404 });
      await expect(
        ipcBridge.conversation.getTurnActivity.invoke({ conversation_id: 'conv-1', turn_id: 'turn-1' })
      ).rejects.toMatchObject({ status: 404 });

      expect(errorSpy).not.toHaveBeenCalled();
      const silencedLogs = debugSpy.mock.calls.filter((call) => String(call[0]).includes('(silenced)'));
      expect(silencedLogs.length).toBeGreaterThanOrEqual(2);
    } finally {
      errorSpy.mockRestore();
      debugSpy.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
