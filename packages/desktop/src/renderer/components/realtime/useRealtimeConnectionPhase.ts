/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { RealtimeConnectionState } from '@/common/adapter/ipcBridge';
import { useEffect, useReducer } from 'react';
import {
  RECOVERED_VISIBLE_MS,
  SHOW_DELAY_MS,
  createNoticeState,
  isDisconnectedTransport,
  reduceNoticeState,
  type NoticePhase,
  type NoticeState,
} from './realtimeNoticeState';

function readHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

function readTransportState(): RealtimeConnectionState {
  try {
    return ipcBridge.realtime.getConnectionState?.() ?? 'connecting';
  } catch {
    return 'connecting';
  }
}

function initState(): NoticeState {
  return createNoticeState(readTransportState(), readHidden());
}

/**
 * Watches the shared realtime connection and maps it to a non-blocking notice
 * phase. Delays showing until a disconnect survives SHOW_DELAY_MS, suppresses
 * notices while the document is hidden, and shows a short recovered state only
 * when a visible banner was actually displayed.
 */
export function useRealtimeConnectionPhase(): NoticePhase {
  const [state, dispatch] = useReducer(reduceNoticeState, undefined, initState);

  useEffect(() => {
    const unsubscribe = ipcBridge.realtime.connectionState.on((event) => {
      dispatch({ type: 'transport', state: event.state });
    });
    dispatch({ type: 'transport', state: readTransportState() });

    const onVisibilityChange = () => {
      dispatch({ type: 'visibility', hidden: readHidden() });
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      unsubscribe();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, []);

  useEffect(() => {
    if (state.hidden) return undefined;
    if (state.phase === 'hidden' && isDisconnectedTransport(state.transport)) {
      const timer = window.setTimeout(() => dispatch({ type: 'show-due' }), SHOW_DELAY_MS);
      return () => window.clearTimeout(timer);
    }
    if (state.phase === 'recovered') {
      const timer = window.setTimeout(() => dispatch({ type: 'recovered-due' }), RECOVERED_VISIBLE_MS);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [state]);

  return state.phase;
}
