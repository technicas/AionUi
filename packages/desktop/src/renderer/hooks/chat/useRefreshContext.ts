/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AcpModelInfo } from '@/common/types/platform/acpTypes';
import { useCallback, useRef } from 'react';

export type RefreshContextResult = 'success' | 'single' | 'unavailable' | 'failed' | 'busy';

type UseRefreshContextOptions = {
  model_info: AcpModelInfo | null;
  /** Config-option id backing the model selector (see useAcpModelInfo). */
  modelOptionId: string | null;
  setConfigOption: (optionId: string, value: string) => Promise<unknown>;
  /** Pause between the two switches so the request/cache key changes. */
  settleMs?: number;
};

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * `/refresh` (REQ-020): escape long-context output degeneration by switching to
 * another model and immediately back. The pair of switches changes the request's
 * model field and sequence, forcing the upstream prompt cache to miss and
 * recompute instead of replaying the degraded state.
 *
 * Local only: nothing is sent to the conversation. Re-entrant calls return
 * `busy` while one refresh is in flight; a conversation with a single model is
 * reported as `single` and left untouched.
 */
export const useRefreshContext = ({
  model_info,
  modelOptionId,
  setConfigOption,
  settleMs = 500,
}: UseRefreshContextOptions) => {
  const inFlightRef = useRef(false);

  const run = useCallback(async (): Promise<RefreshContextResult> => {
    if (inFlightRef.current) return 'busy';

    const models = model_info?.available_models ?? [];
    const current = model_info?.current_model_id ?? null;
    if (!current || models.length === 0 || !modelOptionId) return 'unavailable';
    const other = models.find((model) => model.id !== current);
    if (!other) return 'single';

    inFlightRef.current = true;
    try {
      await setConfigOption(modelOptionId, other.id);
      await wait(settleMs);
      await setConfigOption(modelOptionId, current);
      return 'success';
    } catch {
      // The first switch may have landed while the switch back failed; surface
      // a failure. Never retry automatically — each retry switches models again
      // and can loop on a rejecting agent.
      return 'failed';
    } finally {
      inFlightRef.current = false;
    }
  }, [model_info, modelOptionId, setConfigOption, settleMs]);

  return { run };
};
