import { describe, expect, it } from 'vitest';
import { BackendHttpError } from '@/common/adapter/httpBridge';
import {
  getSkillImportErrorMessage,
  getSkillMarketInstallErrorMessage,
  getSkillUrlImportErrorMessage,
} from '@/renderer/pages/settings/SkillsSettings/skillImportMessages';

const t = ((key: string, options?: { defaultValue?: string }) => key) as never;

const httpError = (status: number, code: string, body: Record<string, unknown> = {}) =>
  new BackendHttpError({
    method: 'POST',
    path: '/api/skills/test',
    status,
    body: { code, error: body.error ?? 'backend message', details: body.details },
  });

describe('getSkillUrlImportErrorMessage (design §3.1)', () => {
  it.each([
    [400, 'SKILL_IMPORT_URL_INVALID', 'settings.skillsHub.urlImportErrorInvalid'],
    [400, 'SKILL_IMPORT_URL_FORBIDDEN_TARGET', 'settings.skillsHub.urlImportErrorPrivateHost'],
    [400, 'SKILL_IMPORT_URL_UNSUPPORTED', 'settings.skillsHub.urlImportErrorUnsupportedUrl'],
    [400, 'SKILL_IMPORT_URL_UNSUPPORTED_TYPE', 'settings.skillsHub.urlImportErrorUnsupported'],
    [413, 'SKILL_IMPORT_URL_TOO_LARGE', 'settings.skillsHub.urlImportErrorTooLarge'],
    [504, 'SKILL_IMPORT_URL_TIMEOUT', 'settings.skillsHub.urlImportErrorTimeout'],
    [502, 'SKILL_IMPORT_URL_FETCH_FAILED', 'settings.skillsHub.urlImportErrorNetwork'],
  ])('maps %i %s → %s', (status, code, expectedKey) => {
    const result = getSkillUrlImportErrorMessage(httpError(status, code), t);
    expect(result.message).toBe(expectedKey);
  });

  it('appends actual/limit detail for 413 too-large errors', () => {
    const result = getSkillUrlImportErrorMessage(
      httpError(413, 'SKILL_IMPORT_URL_TOO_LARGE', {
        details: { actual_bytes: 2 * 1024 * 1024, limit_bytes: 1024 * 1024 },
      }),
      t
    );
    expect(result.message).toBe('settings.skillsHub.urlImportErrorTooLarge');
    expect(result.detail).toBe('2.0 MB / 1.0 MB');
  });

  it('falls back to the shared importErrors table for SKILL_IMPORT_* codes', () => {
    expect(getSkillUrlImportErrorMessage(httpError(400, 'SKILL_IMPORT_INVALID_ZIP'), t).message).toBe(
      'settings.skillsHub.importErrors.SKILL_IMPORT_INVALID_ZIP'
    );
    const disallowed = getSkillUrlImportErrorMessage(
      httpError(400, 'SKILL_IMPORT_DISALLOWED_FILE_TYPE', { details: { error_path: 'bin/tool.exe' } }),
      t
    );
    expect(disallowed.message).toBe('settings.skillsHub.importErrors.SKILL_IMPORT_DISALLOWED_FILE_TYPE');
    expect(disallowed.detail).toBe('bin/tool.exe');
    const tooMany = getSkillUrlImportErrorMessage(
      httpError(400, 'SKILL_IMPORT_TOO_MANY_FILES', { details: { count: 1200, limit: 1000 } }),
      t
    );
    expect(tooMany.message).toBe('settings.skillsHub.importErrors.SKILL_IMPORT_TOO_MANY_FILES');
    expect(tooMany.detail).toBe('1200 / 1000');
  });

  it('uses urlImportFailed with the backend message as detail for unknown codes', () => {
    const result = getSkillUrlImportErrorMessage(httpError(500, 'SOMETHING_ELSE', { error: 'boom' }), t);
    expect(result).toEqual({ message: 'settings.skillsHub.urlImportFailed', detail: 'boom' });
  });

  it('returns urlImportFailed for non-HTTP errors', () => {
    expect(getSkillUrlImportErrorMessage(new Error('offline'), t)).toEqual({
      message: 'settings.skillsHub.urlImportFailed',
    });
  });
});

describe('getSkillMarketInstallErrorMessage (design §2.3)', () => {
  it.each([
    [404, 'SKILL_MARKET_SKILL_NOT_FOUND', 'settings.skillsHub.marketErrorNotFound'],
    [404, 'SKILL_MARKET_SOURCE_UNKNOWN', 'settings.skillsHub.marketErrorNotFound'],
    [409, 'SKILL_MARKET_BUILTIN_CONFLICT', 'settings.skillsHub.marketErrorBuiltinConflict'],
    [502, 'SKILL_MARKET_FETCH_FAILED', 'settings.skillsHub.marketErrorFetchFailed'],
    [503, 'SKILL_MARKET_UNAVAILABLE', 'settings.skillsHub.marketErrorUnavailable'],
  ])('maps %i %s → %s', (status, code, expectedKey) => {
    expect(getSkillMarketInstallErrorMessage(httpError(status, code), t)).toBe(expectedKey);
  });

  it('uses the backend message for ambiguous installs, then marketInstallFailed', () => {
    expect(
      getSkillMarketInstallErrorMessage(httpError(409, 'SKILL_MARKET_AMBIGUOUS', { error: 'multiple matches' }), t)
    ).toBe('multiple matches');
    expect(getSkillMarketInstallErrorMessage(httpError(409, 'SKILL_MARKET_AMBIGUOUS', { error: '' }), t)).toBe(
      'settings.skillsHub.marketInstallFailed'
    );
  });

  it('maps shared import errors (including the two new codes)', () => {
    expect(getSkillMarketInstallErrorMessage(httpError(400, 'SKILL_IMPORT_DISALLOWED_FILE_TYPE'), t)).toBe(
      'settings.skillsHub.importErrors.SKILL_IMPORT_DISALLOWED_FILE_TYPE'
    );
    expect(getSkillMarketInstallErrorMessage(httpError(400, 'SKILL_IMPORT_TOO_MANY_FILES'), t)).toBe(
      'settings.skillsHub.importErrors.SKILL_IMPORT_TOO_MANY_FILES'
    );
    expect(getSkillMarketInstallErrorMessage(httpError(400, 'SKILL_IMPORT_SYMLINK_ENTRY'), t)).toBe(
      'settings.skillsHub.importErrors.SKILL_IMPORT_SYMLINK_ENTRY'
    );
  });

  it('falls back to backend message, then marketInstallFailed', () => {
    expect(getSkillMarketInstallErrorMessage(httpError(500, 'UNKNOWN', { error: 'disk full' }), t)).toBe('disk full');
    expect(getSkillMarketInstallErrorMessage(httpError(500, 'UNKNOWN', { error: '' }), t)).toBe(
      'settings.skillsHub.marketInstallFailed'
    );
    expect(getSkillMarketInstallErrorMessage(new Error('network'), t)).toBe('settings.skillsHub.marketInstallFailed');
  });
});

describe('getSkillImportErrorMessage', () => {
  it('covers the two new shared codes as well', () => {
    expect(getSkillImportErrorMessage(httpError(400, 'SKILL_IMPORT_DISALLOWED_FILE_TYPE'), t)).toBe(
      'settings.skillsHub.importErrors.SKILL_IMPORT_DISALLOWED_FILE_TYPE'
    );
    expect(getSkillImportErrorMessage(httpError(400, 'SKILL_IMPORT_TOO_MANY_FILES'), t)).toBe(
      'settings.skillsHub.importErrors.SKILL_IMPORT_TOO_MANY_FILES'
    );
  });
});
