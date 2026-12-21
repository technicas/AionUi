/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

export type PreviewContentType =
  | 'markdown'
  | 'diff'
  | 'code'
  | 'html'
  | 'pdf'
  | 'ppt'
  | 'word'
  | 'excel'
  | 'image'
  // Plain text with a table shape. Split out of `excel` because officecli — the
  // renderer `excel` routes to — does not accept .csv at all, so every CSV opened
  // failed there while being perfectly readable as text.
  | 'csv'
  // Formats we can identify but genuinely cannot render: legacy Office binaries,
  // ODF, macro-enabled Office, and HEIC. Previously these were routed to a
  // renderer that could not open them, so they failed with a message telling the
  // user to install officecli — which would not have helped for any of them.
  | 'unsupported'
  | 'url'
  | 'browser';

export interface RemoteImageFetchRequest {
  url: string;
}

/**
 * BUG-125: built-in officecli install manifest entry exposed to the client for
 * consent. Version / URLs / SHA-256 come from AionCore's pinned manifest; the
 * client never supplies them.
 */
export type OfficecliInstallPlan = {
  /** `missing` or `update`. */
  reason: string;
  /** Delivery mode; AionCore always uses `download_asset` now. */
  mode?: string;
  current_version?: string;
  target_version: string;
  source_url: string;
  fallback_url?: string;
  sha256: string;
  size_bytes?: number;
  install_path?: string;
  release_notes_url?: string;
};

/** Response payload of `POST /api/office/officecli/install`. */
export type OfficecliInstallResult = {
  ok: boolean;
  error?: string;
  error_details?: string;
  installed_version?: string;
  install_path?: string;
};

/** `POST /api/{word|excel|ppt}-preview/start` response (BUG-125 additive fields). */
export type OfficePreviewStartResult = {
  url: string;
  error?: string;
  install_plan?: OfficecliInstallPlan;
  error_details?: string;
};
