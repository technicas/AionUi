/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { CdnGenericProvider } from './cdnGenericProvider';
import type { CdnGenericProviderConfiguration } from './cdnGenericProvider';

export const CDN_UPDATE_BASE_URL = 'https://static.aionui.com/releases';

/**
 * Whether auto-update may contact the upstream feed.
 *
 * Fork builds default to disabled: the upstream CDN serves the official
 * package, which would overwrite this build. All update entry points check
 * this helper before any network I/O, and the startup auto-check and
 * auto-install-on-quit are gated too. `AIONUI_ENABLE_AUTO_UPDATE=1` is an
 * explicit opt-in for debugging; upstream behaviour is restored by removing
 * the guards that call this helper.
 */
export function isAutoUpdateEnabled(): boolean {
  return process.env.AIONUI_ENABLE_AUTO_UPDATE === '1';
}

export type CdnFeedOptions = CdnGenericProviderConfiguration & {
  updateProvider: typeof CdnGenericProvider;
};

export function buildCdnFeedOptions(): CdnFeedOptions {
  return {
    provider: 'custom',
    url: CDN_UPDATE_BASE_URL,
    updateProvider: CdnGenericProvider,
  };
}
