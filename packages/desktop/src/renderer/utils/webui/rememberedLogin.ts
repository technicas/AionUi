/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Remember-me credential helpers shared by the login page and the WebUI
 * rename flow. The obfuscation is not cryptographic — it only avoids storing
 * plaintext credentials verbatim.
 */

export const REMEMBER_ME_KEY = 'rememberMe';
export const REMEMBERED_USERNAME_KEY = 'rememberedUsername';
export const REMEMBERED_PASSWORD_KEY = 'rememberedPassword';

export const obfuscate = (text: string): string => {
  const encoded = btoa(encodeURIComponent(text));
  return encoded.split('').toReversed().join('');
};

export const deobfuscate = (text: string): string => {
  try {
    const reversed = text.split('').toReversed().join('');
    return decodeURIComponent(atob(reversed));
  } catch {
    return '';
  }
};

/**
 * Update the remembered username after a rename, keeping the remembered
 * password (unchanged) and only touching storage when "remember me" was used.
 */
export function updateRememberedUsernameAfterRename(username: string): void {
  try {
    if (localStorage.getItem(REMEMBER_ME_KEY) !== 'true') return;
    if (!localStorage.getItem(REMEMBERED_USERNAME_KEY)) return;
    localStorage.setItem(REMEMBERED_USERNAME_KEY, obfuscate(username));
  } catch {
    /* storage unavailable — best effort */
  }
}
