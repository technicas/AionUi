/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * BUG-094: provider-level custom HTTP headers (`IProvider.extra_headers`).
 *
 * Pure helpers (no React/DOM) shared by the settings UI and tests. Validation
 * mirrors aionrs (`TransportCompat.extra_headers` / `apply_extra_headers`) so a
 * header accepted here is not silently skipped at request time.
 */

import type { IProvider } from '@/common/config/storage';

/** Compile-time switch; enabled with AionCore P5-1097 (BUG-094 backend). */
export const EXTRA_HEADERS_UI_ENABLED = true;

export const MAX_EXTRA_HEADERS = 50;
export const MAX_HEADER_NAME_LENGTH = 128;
export const MAX_HEADER_VALUE_LENGTH = 4096;

/** Transport-managed headers rejected by aionrs `RESERVED_EXTRA_HEADERS` (transport.rs:25-34). */
export const RESERVED_HEADER_NAMES: ReadonlySet<string> = new Set([
  'host',
  'content-length',
  'content-type',
  'transfer-encoding',
  'connection',
  'te',
  'trailer',
  'upgrade',
]);

export const SENSITIVE_HEADER_NAMES: ReadonlySet<string> = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'x-auth-token',
  'x-access-token',
  'x-goog-api-key',
  'cookie',
  'set-cookie',
  'ocp-apim-subscription-key',
]);

export const AUTH_OVERRIDE_HEADER_NAMES: ReadonlySet<string> = new Set([
  'authorization',
  'proxy-authorization',
  'x-api-key',
  'api-key',
  'x-goog-api-key',
]);

const SENSITIVE_NAME_PATTERN =
  /(?:^|[-_])(?:auth|authorization|token|secret|key|password|passwd|cookie|credential)(?:$|[-_])/i;
const HEADER_NAME_TOKEN_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
// Visible ASCII (0x20-0x7E) plus horizontal tab; matches HeaderValue::from_str.
const HEADER_VALUE_INVALID_PATTERN = /[^\t\x20-\x7E]/;

export type ExtraHeaderRow = { id: string; name: string; value: string };

export type HeaderErrorCode =
  | 'nameRequired'
  | 'nameInvalid'
  | 'nameReserved'
  | 'nameTooLong'
  | 'valueRequired'
  | 'valueInvalid'
  | 'valueTooLong'
  | 'duplicateName'
  | 'tooMany';

export type HeaderRowErrors = { name?: HeaderErrorCode; value?: HeaderErrorCode };

export type HeaderValidationResult = {
  errors: Record<string, HeaderRowErrors>;
  tooMany: boolean;
  blockSubmit: boolean;
  first?: { id: string; code: HeaderErrorCode; params?: Record<string, string | number> };
};

let rowIdSequence = 0;
const defaultRowId = (): string => `extra-header-${++rowIdSequence}`;

/** Only Anthropic/OpenAI-compatible transports apply extra headers (bedrock/vertex sign differently). */
export const supportsExtraHeaders = (platform: string | undefined | null): boolean => {
  const p = (platform ?? '').trim().toLowerCase();
  if (!p) return false;
  return p !== 'bedrock' && p !== 'aws-bedrock' && p !== 'gemini-vertex-ai' && p !== 'gemini-with-google-auth';
};

export const isSensitiveHeaderName = (name: string): boolean => {
  const normalized = (name ?? '').trim().toLowerCase();
  if (!normalized) return false;
  if (SENSITIVE_HEADER_NAMES.has(normalized)) return true;
  return SENSITIVE_NAME_PATTERN.test(normalized);
};

export const isAuthOverrideHeaderName = (name: string): boolean =>
  AUTH_OVERRIDE_HEADER_NAMES.has((name ?? '').trim().toLowerCase());

export const headerNameError = (name: string): 'nameInvalid' | 'nameReserved' | 'nameTooLong' | null => {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return null;
  // Same precedence as backend validate_extra_headers: length → tchar → reserved.
  if (trimmed.length > MAX_HEADER_NAME_LENGTH) return 'nameTooLong';
  if (!HEADER_NAME_TOKEN_PATTERN.test(trimmed)) return 'nameInvalid';
  if (RESERVED_HEADER_NAMES.has(trimmed.toLowerCase())) return 'nameReserved';
  return null;
};

export const headerValueError = (value: string): 'valueInvalid' | 'valueTooLong' | null => {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_HEADER_VALUE_LENGTH) return 'valueTooLong';
  if (HEADER_VALUE_INVALID_PATTERN.test(value ?? '')) return 'valueInvalid';
  return null;
};

/**
 * Single source of validation truth for both inline row errors and the
 * Form.Item validator. Pure: never mutates `rows`.
 */
export const validateHeaderRows = (
  rows: ReadonlyArray<Pick<ExtraHeaderRow, 'id' | 'name' | 'value'>>
): HeaderValidationResult => {
  const errors: Record<string, HeaderRowErrors> = {};
  const seenNames = new Set<string>();
  let nonEmptyRows = 0;
  let first: HeaderValidationResult['first'];

  for (const row of rows) {
    const name = typeof row.name === 'string' ? row.name : '';
    const value = typeof row.value === 'string' ? row.value : '';
    const trimmedName = name.trim();
    const trimmedValue = value.trim();
    const rowErrors: HeaderRowErrors = {};

    if (trimmedName === '' && trimmedValue === '') {
      // Fully empty row: allowed draft state, dropped on serialize.
      continue;
    }
    nonEmptyRows += 1;

    if (trimmedName === '') {
      rowErrors.name = 'nameRequired';
    } else {
      const baseErr = headerNameError(name);
      if (baseErr) rowErrors.name = baseErr;
    }

    if (trimmedValue === '') {
      rowErrors.value = 'valueRequired';
    } else {
      const baseErr = headerValueError(value);
      if (baseErr) rowErrors.value = baseErr;
    }

    if (trimmedName !== '') {
      const lower = trimmedName.toLowerCase();
      if (seenNames.has(lower)) {
        if (!rowErrors.name) rowErrors.name = 'duplicateName';
      } else {
        seenNames.add(lower);
      }
    }

    if (rowErrors.name || rowErrors.value) {
      errors[row.id] = rowErrors;
      if (!first) {
        if (rowErrors.name) {
          const params: Record<string, string | number> = {};
          if (rowErrors.name === 'nameReserved') params.name = trimmedName;
          if (rowErrors.name === 'nameTooLong') params.max = MAX_HEADER_NAME_LENGTH;
          first = {
            id: row.id,
            code: rowErrors.name,
            ...(Object.keys(params).length > 0 ? { params } : {}),
          };
        } else if (rowErrors.value) {
          const params: Record<string, string | number> = {};
          if (rowErrors.value === 'valueTooLong') params.max = MAX_HEADER_VALUE_LENGTH;
          first = {
            id: row.id,
            code: rowErrors.value,
            ...(Object.keys(params).length > 0 ? { params } : {}),
          };
        }
      }
    }
  }

  // Count only filled rows so blank draft rows never trigger the limit
  // (mirrors the backend, which validates the serialized map).
  const tooMany = nonEmptyRows > MAX_EXTRA_HEADERS;
  const hasRowErrors = Object.keys(errors).length > 0;
  return {
    errors,
    tooMany,
    blockSubmit: tooMany || hasRowErrors,
    ...(first ? { first } : {}),
  };
};

/** Trim names/values, drop fully empty rows, keep casing and insertion order. */
export const rowsToRecord = (rows: ReadonlyArray<Pick<ExtraHeaderRow, 'name' | 'value'>>): Record<string, string> => {
  const record: Record<string, string> = {};
  for (const row of rows ?? []) {
    const name = typeof row?.name === 'string' ? row.name.trim() : '';
    const value = typeof row?.value === 'string' ? row.value.trim() : '';
    if (!name) continue;
    record[name] = value;
  }
  return record;
};

export const createEmptyHeaderRow = (createId: () => string = defaultRowId): ExtraHeaderRow => ({
  id: createId(),
  name: '',
  value: '',
});

export const recordToRows = (
  record: Record<string, string> | undefined,
  createId: () => string = defaultRowId
): ExtraHeaderRow[] => {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return [];
  return Object.entries(record).map(([name, value]) => ({
    id: createId(),
    name,
    value: typeof value === 'string' ? value : String(value ?? ''),
  }));
};

/**
 * Build the `extra_headers` field for anonymous probe requests
 * (`fetch-models` / `detect-protocol`).
 *
 * Returns `undefined` when the UI switch is off, the platform does not support
 * extra headers (bedrock/vertex sign differently), or no non-empty rows are
 * filled. Callers spread the result conditionally so the wire field is omitted
 * entirely in those cases.
 */
export const buildProbeExtraHeaders = (
  platform: string | undefined | null,
  rows: ReadonlyArray<Pick<ExtraHeaderRow, 'name' | 'value'>> | undefined | null,
  enabled: boolean
): Record<string, string> | undefined => {
  if (!enabled || !supportsExtraHeaders(platform)) return undefined;
  const record = rowsToRecord(rows ?? []);
  return Object.keys(record).length > 0 ? record : undefined;
};

/**
 * Apply an optional header record onto a provider payload.
 * - `undefined` → delete the key (create: no config; edit: keep server value)
 * - object (including `{}`) → set it (`{}` explicitly clears on PUT)
 */
export const withExtraHeaders = <T extends Pick<IProvider, 'extra_headers'>>(
  provider: T,
  record: Record<string, string> | undefined
): T => {
  const next = { ...provider };
  if (record === undefined) {
    delete next.extra_headers;
  } else {
    next.extra_headers = record;
  }
  return next;
};

/** Whether the saved provider echoed an `extra_headers` object (values may be masked/reordered). */
export const hasBackendAcceptedExtraHeaders = (submitted: Record<string, string>, saved: unknown): boolean => {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return false;
  if (!Object.prototype.hasOwnProperty.call(saved, 'extra_headers')) return false;
  const value = (saved as { extra_headers?: unknown }).extra_headers;
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
};

/** Warn only when non-empty headers were submitted but the backend did not echo the field. */
export const shouldWarnExtraHeadersUnsupported = (
  submitted: Record<string, string> | undefined,
  saved: unknown
): boolean => {
  if (!submitted || Object.keys(submitted).length === 0) return false;
  return !hasBackendAcceptedExtraHeaders(submitted, saved);
};
