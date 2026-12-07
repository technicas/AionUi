/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';

/**
 * Only these two schemes may be handed to the OS. The backend shell endpoint
 * also permits `mailto`, but nothing in chat should be able to launch a mail
 * client through a right-click, so the renderer narrows it further.
 */
export const isHttpUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Hand an http(s) URL to the system default browser.
 *
 * Returns false without calling the shell for anything that is not http(s) —
 * callers use that to keep the menu item inert rather than fail after the fact.
 */
export const openUrlInSystemBrowser = async (url: string): Promise<boolean> => {
  if (!isHttpUrl(url)) return false;
  await ipcBridge.shell.openExternal.invoke(url);
  return true;
};
