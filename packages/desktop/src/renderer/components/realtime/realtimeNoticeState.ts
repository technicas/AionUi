/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type RealtimeTransportState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type NoticePhase = 'hidden' | 'reconnecting' | 'disconnected' | 'recovered';

export type NoticeState = {
  phase: NoticePhase;
  transport: RealtimeTransportState;
  hidden: boolean;
};

export type NoticeAction =
  | { type: 'transport'; state: RealtimeTransportState }
  | { type: 'visibility'; hidden: boolean }
  | { type: 'show-due' }
  | { type: 'recovered-due' };

/** Show the banner only when a disconnect lasts at least this long (avoids short blips). */
export const SHOW_DELAY_MS = 2_000;
/** Keep the "restored" confirmation visible briefly, then hide it. */
export const RECOVERED_VISIBLE_MS = 2_500;

export function createNoticeState(transport: RealtimeTransportState, hidden: boolean): NoticeState {
  return { phase: 'hidden', transport, hidden };
}

export function isDisconnectedTransport(state: RealtimeTransportState): boolean {
  return state === 'reconnecting' || state === 'disconnected';
}

export function reduceNoticeState(state: NoticeState, action: NoticeAction): NoticeState {
  switch (action.type) {
    case 'visibility': {
      if (state.hidden === action.hidden) return state;
      return { ...state, hidden: action.hidden, phase: 'hidden' };
    }
    case 'transport': {
      const nextTransport = action.state;
      if (state.transport === nextTransport) return state;

      if (nextTransport === 'connected') {
        const wasShowing = !state.hidden && (state.phase === 'reconnecting' || state.phase === 'disconnected');
        return {
          ...state,
          transport: nextTransport,
          phase: wasShowing ? 'recovered' : 'hidden',
        };
      }

      if (isDisconnectedTransport(nextTransport)) {
        if (state.hidden) {
          return { ...state, transport: nextTransport, phase: 'hidden' };
        }
        if (state.phase === 'reconnecting' || state.phase === 'disconnected') {
          const nextPhase: NoticePhase = nextTransport === 'reconnecting' ? 'reconnecting' : 'disconnected';
          return { ...state, transport: nextTransport, phase: nextPhase };
        }
        // Never shown yet (grace pending) or interrupted recovered banner: restart grace.
        return { ...state, transport: nextTransport, phase: 'hidden' };
      }

      return { ...state, transport: nextTransport, phase: 'hidden' };
    }
    case 'show-due': {
      if (state.hidden || state.phase !== 'hidden') return state;
      if (!isDisconnectedTransport(state.transport)) return state;
      const nextPhase: NoticePhase = state.transport === 'reconnecting' ? 'reconnecting' : 'disconnected';
      return { ...state, phase: nextPhase };
    }
    case 'recovered-due': {
      if (state.phase !== 'recovered') return state;
      return { ...state, phase: 'hidden' };
    }
  }
}
