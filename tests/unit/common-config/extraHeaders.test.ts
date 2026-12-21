/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  EXTRA_HEADERS_UI_ENABLED,
  buildProbeExtraHeaders,
  MAX_EXTRA_HEADERS,
  MAX_HEADER_NAME_LENGTH,
  MAX_HEADER_VALUE_LENGTH,
  createEmptyHeaderRow,
  hasBackendAcceptedExtraHeaders,
  headerNameError,
  headerValueError,
  isAuthOverrideHeaderName,
  isSensitiveHeaderName,
  recordToRows,
  rowsToRecord,
  shouldWarnExtraHeadersUnsupported,
  supportsExtraHeaders,
  validateHeaderRows,
  withExtraHeaders,
  type ExtraHeaderRow,
} from '@/common/utils/extraHeaders';

const row = (id: string, name: string, value: string): ExtraHeaderRow => ({ id, name, value });

describe('extraHeaders constants', () => {
  it('ships enabled now that the backend supports extra_headers', () => {
    expect(EXTRA_HEADERS_UI_ENABLED).toBe(true);
    expect(MAX_EXTRA_HEADERS).toBe(50);
    expect(MAX_HEADER_NAME_LENGTH).toBe(128);
    expect(MAX_HEADER_VALUE_LENGTH).toBe(4096);
  });
});

describe('supportsExtraHeaders', () => {
  it('accepts anthropic/openai-compatible platforms and rejects bedrock/vertex', () => {
    for (const platform of [
      'custom',
      'new-api',
      'anthropic',
      'openai',
      'gemini',
      'deepseek',
      'openrouter',
      'Moonshot',
    ]) {
      expect(supportsExtraHeaders(platform), platform).toBe(true);
    }
    for (const platform of [
      'bedrock',
      'AWS-Bedrock',
      ' aws-bedrock ',
      'gemini-vertex-ai',
      'gemini-with-google-auth',
      '',
      '   ',
      undefined,
      null,
    ]) {
      expect(supportsExtraHeaders(platform), String(platform)).toBe(false);
    }
  });
});

describe('sensitive/auth header classification', () => {
  it('detects sensitive header names by exact set and token pattern', () => {
    for (const name of [
      'Authorization',
      'authorization',
      'X-API-KEY',
      'Cookie',
      'Set-Cookie',
      'Proxy-Authorization',
      'x-goog-api-key',
      'x-gateway-token',
      'x-tenant-secret',
      'idempotency-key',
      'OCP-APIM-Subscription-Key',
    ]) {
      expect(isSensitiveHeaderName(name), name).toBe(true);
    }
    for (const name of [
      'anthropic-beta',
      'anthropic-version',
      'x-tenant-id',
      'x-request-id',
      'content-type',
      '',
      '   ',
    ]) {
      expect(isSensitiveHeaderName(name), name).toBe(false);
    }
  });

  it('detects auth override headers', () => {
    for (const name of ['authorization', 'Proxy-Authorization', 'X-API-KEY', 'api-key', 'x-goog-api-key']) {
      expect(isAuthOverrideHeaderName(name)).toBe(true);
    }
    for (const name of ['x-auth-token', 'anthropic-beta', '', 'x-tenant-id']) {
      expect(isAuthOverrideHeaderName(name), name).toBe(false);
    }
  });
});

describe('headerNameError', () => {
  it('accepts RFC 7230 token names', () => {
    expect(headerNameError('anthropic-beta')).toBeNull();
    expect(headerNameError('X-Custom_1')).toBeNull();
    expect(headerNameError("!#$%&'*+-.^_`|~")).toBeNull();
    expect(headerNameError('')).toBeNull();
    expect(headerNameError('   ')).toBeNull();
  });

  it('rejects invalid characters', () => {
    for (const name of ['bad header', 'a:b', 'a(b)', 'a/b', '名称', 'a\rb', 'a\nb']) {
      expect(headerNameError(name), JSON.stringify(name)).toBe('nameInvalid');
    }
  });

  it('rejects reserved transport headers case-insensitively', () => {
    for (const name of [
      'Host',
      'CONTENT-TYPE',
      'te',
      'upgrade',
      '  Transfer-Encoding  ',
      'connection',
      'trailer',
      'content-length',
    ]) {
      expect(headerNameError(name), name).toBe('nameReserved');
    }
  });

  it('enforces the length cap after trimming', () => {
    expect(headerNameError('a'.repeat(128))).toBeNull();
    expect(headerNameError('a'.repeat(129))).toBe('nameTooLong');
    expect(headerNameError(`  ${'a'.repeat(128)}  `)).toBeNull();
    // Backend precedence: length before tchar/reserved.
    expect(headerNameError(`${'bad '.repeat(40)}`)).toBe('nameTooLong');
  });
});

describe('headerValueError', () => {
  it('accepts visible ASCII plus tab', () => {
    expect(headerValueError('Bearer abc.123')).toBeNull();
    expect(headerValueError('oauth-2025-04-20')).toBeNull();
    expect(headerValueError('a\tb')).toBeNull();
    expect(headerValueError('')).toBeNull();
    expect(headerValueError('   ')).toBeNull();
  });

  it('rejects control characters, non-ASCII and line breaks', () => {
    for (const value of ['a\nb', 'a\rb', '中文', 'a\x00b', 'a\x7fb', 'aéb']) {
      expect(headerValueError(value), JSON.stringify(value)).toBe('valueInvalid');
    }
  });

  it('enforces the length cap', () => {
    expect(headerValueError('a'.repeat(4096))).toBeNull();
    expect(headerValueError('a'.repeat(4097))).toBe('valueTooLong');
  });
});

describe('validateHeaderRows', () => {
  it('treats empty and fully blank rows as valid drafts', () => {
    const empty = validateHeaderRows([]);
    expect(empty).toEqual({ errors: {}, tooMany: false, blockSubmit: false });
    const blank = validateHeaderRows([row('1', '', ''), row('2', '   ', '  ')]);
    expect(blank.errors).toEqual({});
    expect(blank.blockSubmit).toBe(false);
  });

  it('reports required errors for half-filled rows', () => {
    const missingValue = validateHeaderRows([row('1', 'x-a', '')]);
    expect(missingValue.errors).toEqual({ '1': { value: 'valueRequired' } });
    expect(missingValue.first?.code).toBe('valueRequired');
    expect(missingValue.blockSubmit).toBe(true);

    const missingName = validateHeaderRows([row('1', '', 'v')]);
    expect(missingName.errors).toEqual({ '1': { name: 'nameRequired' } });
    expect(missingName.first?.code).toBe('nameRequired');
  });

  it('accepts valid rows and reports no errors', () => {
    const result = validateHeaderRows([
      row('1', 'anthropic-beta', 'oauth-2025-04-20'),
      row('2', 'x-tenant-id', 'team-42'),
    ]);
    expect(result.errors).toEqual({});
    expect(result.tooMany).toBe(false);
    expect(result.blockSubmit).toBe(false);
    expect(result.first).toBeUndefined();
  });

  it('flags case-insensitive duplicates only on later rows', () => {
    const two = validateHeaderRows([row('1', 'Anthropic-Beta', 'a'), row('2', 'anthropic-beta', 'b')]);
    expect(two.errors).toEqual({ '2': { name: 'duplicateName' } });
    expect(two.errors['1']).toBeUndefined();
    const three = validateHeaderRows([row('1', 'x-a', '1'), row('2', 'X-A', '2'), row('3', 'x-a', '3')]);
    expect(Object.keys(three.errors).toSorted()).toEqual(['2', '3']);
  });

  it('keeps independent errors and picks the first error in row order (name before value)', () => {
    const rows = [
      row('ok', 'x-ok', '1'),
      row('reserved', 'Content-Type', 'application/json'),
      row('invalid', 'bad header', 'x'),
      row('long', 'a'.repeat(129), 'v'),
      row('value', 'x-v', '中文'),
      row('both', 'bad name', ''),
    ];
    const result = validateHeaderRows(rows);
    expect(result.errors.reserved).toEqual({ name: 'nameReserved' });
    expect(result.errors.invalid).toEqual({ name: 'nameInvalid' });
    expect(result.errors.long).toEqual({ name: 'nameTooLong' });
    expect(result.errors.value).toEqual({ value: 'valueInvalid' });
    expect(result.errors.both).toEqual({ name: 'nameInvalid', value: 'valueRequired' });
    expect(result.first).toEqual({ id: 'reserved', code: 'nameReserved', params: { name: 'Content-Type' } });
    expect(result.blockSubmit).toBe(true);
  });

  it('flags >50 rows as tooMany', () => {
    const rows50 = Array.from({ length: 50 }, (_, i) => row(`r${i}`, `x-h${i}`, 'v'));
    expect(validateHeaderRows(rows50).tooMany).toBe(false);
    expect(validateHeaderRows(rows50).blockSubmit).toBe(false);
    const rows51 = [...rows50, row('r50', 'x-h50', 'v')];
    const result = validateHeaderRows(rows51);
    expect(result.tooMany).toBe(true);
    expect(result.blockSubmit).toBe(true);
  });

  it('does not count blank draft rows toward the 50-header limit (matches backend map validation)', () => {
    const rows50 = Array.from({ length: 50 }, (_, i) => row(`r${i}`, `x-h${i}`, 'v'));
    const blanks = [row('blank-1', '', ''), row('blank-2', '   ', '  ')];
    const result = validateHeaderRows([...rows50, ...blanks]);
    expect(result.tooMany).toBe(false);
    expect(result.blockSubmit).toBe(false);
  });

  it('does not mutate its input', () => {
    const rows = [row('1', 'x-a', 'v')];
    const snapshot = JSON.stringify(rows);
    validateHeaderRows(rows);
    expect(JSON.stringify(rows)).toBe(snapshot);
  });
});

describe('serialization helpers', () => {
  it('rowsToRecord trims, drops empty rows and preserves casing/order', () => {
    const record = rowsToRecord([
      { name: '  X-A  ', value: ' v ' },
      { name: '', value: '' },
      { name: '   ', value: 'ignored' },
      { name: 'anthropic-beta', value: 'oauth-2025-04-20' },
    ]);
    expect(record).toEqual({ 'X-A': 'v', 'anthropic-beta': 'oauth-2025-04-20' });
    expect(Object.keys(record)).toEqual(['X-A', 'anthropic-beta']);
    expect(rowsToRecord([])).toEqual({});
  });

  it('recordToRows maps undefined/empty and keeps order', () => {
    expect(recordToRows(undefined)).toEqual([]);
    expect(recordToRows({})).toEqual([]);
    let n = 0;
    const rows = recordToRows({ 'anthropic-beta': 'x', 'x-api-key': 'sk' }, () => `id-${++n}`);
    expect(rows).toEqual([
      { id: 'id-1', name: 'anthropic-beta', value: 'x' },
      { id: 'id-2', name: 'x-api-key', value: 'sk' },
    ]);
  });

  it('buildProbeExtraHeaders gates on flag, platform and non-empty rows', () => {
    const rows = [
      { name: '  x-tenant  ', value: ' acme ' },
      { name: '', value: '' },
    ];
    expect(buildProbeExtraHeaders('custom', rows, true)).toEqual({ 'x-tenant': 'acme' });
    expect(buildProbeExtraHeaders('custom', rows, false)).toBeUndefined();
    expect(buildProbeExtraHeaders('bedrock', rows, true)).toBeUndefined();
    expect(buildProbeExtraHeaders('gemini-vertex-ai', rows, true)).toBeUndefined();
    expect(buildProbeExtraHeaders('gemini-with-google-auth', rows, true)).toBeUndefined();
    expect(buildProbeExtraHeaders('custom', [], true)).toBeUndefined();
    expect(buildProbeExtraHeaders('custom', [{ name: '  ', value: 'x' }], true)).toBeUndefined();
    expect(buildProbeExtraHeaders('custom', undefined, true)).toBeUndefined();
    expect(buildProbeExtraHeaders(undefined, rows, true)).toBeUndefined();
  });

  it('createEmptyHeaderRow uses the injected id generator', () => {
    expect(createEmptyHeaderRow(() => 'row-1')).toEqual({ id: 'row-1', name: '', value: '' });
  });

  it('withExtraHeaders sets, clears and deletes without mutating the input', () => {
    const base = { id: 'p1', extra_headers: { 'x-old': '1' } };
    const set = withExtraHeaders(base, { 'x-a': 'b' });
    expect(set.extra_headers).toEqual({ 'x-a': 'b' });
    expect(base.extra_headers).toEqual({ 'x-old': '1' });

    const cleared = withExtraHeaders(base, {});
    expect(cleared.extra_headers).toEqual({});
    expect('extra_headers' in cleared).toBe(true);

    const deleted = withExtraHeaders(base, undefined);
    expect('extra_headers' in deleted).toBe(false);
  });

  it('hasBackendAcceptedExtraHeaders accepts any echoed object including masked/empty values', () => {
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, { extra_headers: { 'x-a': '••••' } })).toBe(true);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, { extra_headers: {} })).toBe(true);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, { extra_headers: { other: 'x' } })).toBe(true);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, {})).toBe(false);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, { extra_headers: null })).toBe(false);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, { extra_headers: 'masked' })).toBe(false);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, { extra_headers: [] })).toBe(false);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, undefined)).toBe(false);
    expect(hasBackendAcceptedExtraHeaders({ 'x-a': 'b' }, 'saved')).toBe(false);
  });

  it('shouldWarnExtraHeadersUnsupported warns only for non-empty submissions missing echo', () => {
    expect(shouldWarnExtraHeadersUnsupported({ 'x-a': 'b' }, { id: 'p1' })).toBe(true);
    expect(shouldWarnExtraHeadersUnsupported({ 'x-a': 'b' }, undefined)).toBe(true);
    expect(shouldWarnExtraHeadersUnsupported({ 'x-a': 'b' }, { extra_headers: { 'x-a': '••••' } })).toBe(false);
    expect(shouldWarnExtraHeadersUnsupported({}, { id: 'p1' })).toBe(false);
    expect(shouldWarnExtraHeadersUnsupported(undefined, { id: 'p1' })).toBe(false);
  });
});
