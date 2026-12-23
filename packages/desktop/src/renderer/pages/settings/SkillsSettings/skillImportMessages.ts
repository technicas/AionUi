import { isBackendHttpError } from '@/common/adapter/httpBridge';
import type { TFunction } from 'i18next';

type SkillImportFailure = {
  source_name: string;
  code: string;
  error_path?: string;
  actual_bytes?: number;
  limit_bytes?: number;
  line?: number;
  column?: number;
};

type SkillImportResult = {
  skill_name?: string;
  skill_names?: string[];
  failed?: SkillImportFailure[];
};

type SkillImportNotice = {
  type: 'success' | 'warning' | 'error';
  message: string;
  importedNames: string[];
};

const SKILL_IMPORT_ERROR_CODES = new Set([
  'SKILL_INVALID_FRONTMATTER',
  'SKILL_IMPORT_NO_SKILL_FOUND',
  'SKILL_IMPORT_INVALID_SOURCE',
  'SKILL_IMPORT_SYMLINK_ENTRY',
  'SKILL_IMPORT_FILE_TOO_LARGE',
  'SKILL_IMPORT_TOTAL_TOO_LARGE',
  'SKILL_IMPORT_INVALID_ZIP',
  'SKILL_IMPORT_INVALID_NAME',
  'SKILL_IMPORT_FAILED',
  'SKILL_IMPORT_DISALLOWED_FILE_TYPE',
  'SKILL_IMPORT_TOO_MANY_FILES',
]);

const getImportedNames = (result: SkillImportResult): string[] =>
  result.skill_names?.length ? result.skill_names : result.skill_name ? [result.skill_name] : [];

const getSkillImportCodeMessage = (code: string, t: TFunction): string =>
  SKILL_IMPORT_ERROR_CODES.has(code)
    ? t(`settings.skillsHub.importErrors.${code}`, {
        defaultValue: t('settings.skillsHub.importError', { defaultValue: 'Error importing skill' }),
      })
    : t('settings.skillsHub.importError', { defaultValue: 'Error importing skill' });

const formatBytes = (bytes?: number): string | null => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return null;
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(kb >= 10 ? 0 : 1)} KB`;
};

const getFailureDetailMessage = (failure: SkillImportFailure, t: TFunction): string => {
  if (failure.code === 'SKILL_IMPORT_FILE_TOO_LARGE') {
    const actual = formatBytes(failure.actual_bytes);
    const limit = formatBytes(failure.limit_bytes);
    if (failure.error_path && actual && limit) {
      return t('settings.skillsHub.importFailureFileSizeDetail', {
        path: failure.error_path,
        actual,
        limit,
        defaultValue: `${failure.error_path} is ${actual}; limit is ${limit}`,
      });
    }
  }
  if (failure.code === 'SKILL_IMPORT_TOTAL_TOO_LARGE') {
    const actual = formatBytes(failure.actual_bytes);
    const limit = formatBytes(failure.limit_bytes);
    if (actual && limit) {
      return t('settings.skillsHub.importFailureTotalSizeDetail', {
        actual,
        limit,
        defaultValue: `Total size is ${actual}; limit is ${limit}`,
      });
    }
  }
  if (failure.line || failure.column) {
    return t('settings.skillsHub.importFailureLocationDetail', {
      line: failure.line ?? '-',
      column: failure.column ?? '-',
      defaultValue: `Line ${failure.line ?? '-'}, column ${failure.column ?? '-'}`,
    });
  }
  return '';
};

const formatFailures = (failures: SkillImportFailure[], t: TFunction): string =>
  failures
    .map((failure) => {
      const detail = getFailureDetailMessage(failure, t);
      const message = getSkillImportCodeMessage(failure.code, t);
      return detail ? `${failure.source_name}: ${message} (${detail})` : `${failure.source_name}: ${message}`;
    })
    .join('; ');

export const getSkillImportErrorMessage = (error: unknown, t: TFunction): string => {
  if (isBackendHttpError(error) && error.code) {
    return getSkillImportCodeMessage(error.code, t);
  }
  return t('settings.skillsHub.importError', { defaultValue: 'Error importing skill' });
};

export type SkillUrlImportErrorInfo = {
  message: string;
  /** Optional secondary detail line (413 actual/limit, disallowed path, too-many count/limit, backend message). */
  detail?: string;
};

const URL_IMPORT_ERROR_KEYS: Record<string, string> = {
  SKILL_IMPORT_URL_INVALID: 'settings.skillsHub.urlImportErrorInvalid',
  SKILL_IMPORT_URL_FORBIDDEN_TARGET: 'settings.skillsHub.urlImportErrorPrivateHost',
  SKILL_IMPORT_URL_UNSUPPORTED: 'settings.skillsHub.urlImportErrorUnsupportedUrl',
  SKILL_IMPORT_URL_UNSUPPORTED_TYPE: 'settings.skillsHub.urlImportErrorUnsupported',
  SKILL_IMPORT_URL_TOO_LARGE: 'settings.skillsHub.urlImportErrorTooLarge',
  SKILL_IMPORT_URL_TIMEOUT: 'settings.skillsHub.urlImportErrorTimeout',
  SKILL_IMPORT_URL_FETCH_FAILED: 'settings.skillsHub.urlImportErrorNetwork',
};

const URL_IMPORT_ERROR_DEFAULTS: Record<string, string> = {
  SKILL_IMPORT_URL_INVALID: 'Invalid link (use https on port 443 without credentials)',
  SKILL_IMPORT_URL_FORBIDDEN_TARGET: 'Local, private, or reserved addresses are not allowed',
  SKILL_IMPORT_URL_UNSUPPORTED: 'Unsupported link format',
  SKILL_IMPORT_URL_UNSUPPORTED_TYPE: 'The link did not return a zip archive or a readable SKILL.md.',
  SKILL_IMPORT_URL_TOO_LARGE: 'The skill package exceeds the size limit.',
  SKILL_IMPORT_URL_TIMEOUT: 'Download timed out. Please try again.',
  SKILL_IMPORT_URL_FETCH_FAILED: 'Download failed — check your network or whether the link is reachable.',
};

const readErrorDetails = (error: unknown): Record<string, unknown> | undefined => {
  if (!isBackendHttpError(error) || !error.details || typeof error.details !== 'object') return undefined;
  return error.details as Record<string, unknown>;
};

const formatDetailsPair = (
  details: Record<string, unknown> | undefined,
  aKey: string,
  bKey: string
): string | undefined => {
  if (!details) return undefined;
  const a = details[aKey];
  const b = details[bKey];
  if (typeof a !== 'number' || typeof b !== 'number') return undefined;
  return `${a} / ${b}`;
};

/**
 * REQ-056 URL import error mapping (design §3.1): URL-specific codes first,
 * then the shared `SKILL_IMPORT_*` table, then the generic `urlImportFailed`
 * fallback (with backend message as the secondary detail when present).
 */
export const getSkillUrlImportErrorMessage = (error: unknown, t: TFunction): SkillUrlImportErrorInfo => {
  if (isBackendHttpError(error)) {
    const details = readErrorDetails(error);
    if (error.code && URL_IMPORT_ERROR_KEYS[error.code]) {
      let detail: string | undefined;
      if (error.code === 'SKILL_IMPORT_URL_TOO_LARGE' && details) {
        const actual = formatBytes(typeof details.actual_bytes === 'number' ? details.actual_bytes : undefined);
        const limit = formatBytes(typeof details.limit_bytes === 'number' ? details.limit_bytes : undefined);
        if (actual && limit) detail = `${actual} / ${limit}`;
      }
      return {
        message: t(URL_IMPORT_ERROR_KEYS[error.code], { defaultValue: URL_IMPORT_ERROR_DEFAULTS[error.code] }),
        ...(detail ? { detail } : {}),
      };
    }
    if (error.code && SKILL_IMPORT_ERROR_CODES.has(error.code)) {
      let detail: string | undefined;
      if (error.code === 'SKILL_IMPORT_DISALLOWED_FILE_TYPE' && typeof details?.error_path === 'string') {
        detail = details.error_path;
      } else if (error.code === 'SKILL_IMPORT_TOO_MANY_FILES') {
        detail = formatDetailsPair(details, 'count', 'limit');
      }
      return {
        message: getSkillImportCodeMessage(error.code, t),
        ...(detail ? { detail } : {}),
      };
    }
    return {
      message: t('settings.skillsHub.urlImportFailed', { defaultValue: 'Import failed' }),
      ...(error.backendMessage ? { detail: error.backendMessage } : {}),
    };
  }
  return { message: t('settings.skillsHub.urlImportFailed', { defaultValue: 'Import failed' }) };
};

/**
 * REQ-056 market install/update error mapping (design §2.3): `SKILL_MARKET_*`
 * codes → dedicated keys, shared `SKILL_IMPORT_*` codes → importErrors table,
 * unknown → backend message fallback, then generic `marketInstallFailed`.
 */
export const getSkillMarketInstallErrorMessage = (error: unknown, t: TFunction): string => {
  const fallback = t('settings.skillsHub.marketInstallFailed', { defaultValue: 'Installation failed' });
  if (!isBackendHttpError(error)) return fallback;
  switch (error.code) {
    case 'SKILL_MARKET_SKILL_NOT_FOUND':
    case 'SKILL_MARKET_SOURCE_UNKNOWN':
      return t('settings.skillsHub.marketErrorNotFound', {
        defaultValue: 'This skill is no longer in the market catalog — refresh and try again.',
      });
    case 'SKILL_MARKET_BUILTIN_CONFLICT':
      return t('settings.skillsHub.marketErrorBuiltinConflict', {
        defaultValue: 'A built-in skill with this name already exists.',
      });
    case 'SKILL_MARKET_FETCH_FAILED':
      return t('settings.skillsHub.marketErrorFetchFailed', {
        defaultValue: 'Could not fetch the market source (network or proxy issue). Please try again later.',
      });
    case 'SKILL_MARKET_UNAVAILABLE':
      return t('settings.skillsHub.marketErrorUnavailable', {
        defaultValue: 'The skills market is unavailable (no cached catalog yet). Please try again later.',
      });
    case 'SKILL_MARKET_AMBIGUOUS':
      return error.backendMessage || fallback;
    default:
      if (error.code && SKILL_IMPORT_ERROR_CODES.has(error.code)) {
        return getSkillImportCodeMessage(error.code, t);
      }
      return error.backendMessage || fallback;
  }
};

export const buildSkillImportNotice = (result: SkillImportResult, t: TFunction): SkillImportNotice => {
  const importedNames = getImportedNames(result);
  const failures = result.failed ?? [];

  if (failures.length > 0 && importedNames.length > 0) {
    return {
      type: 'warning',
      importedNames,
      message: t('settings.skillsHub.importPartialSuccess', {
        successCount: importedNames.length,
        failureCount: failures.length,
        failures: formatFailures(failures, t),
        defaultValue: `Imported ${importedNames.length} skill(s), ${failures.length} failed: ${formatFailures(failures, t)}`,
      }),
    };
  }

  if (failures.length > 0) {
    return {
      type: 'error',
      importedNames,
      message: t('settings.skillsHub.importAllFailed', {
        failureCount: failures.length,
        failures: formatFailures(failures, t),
        defaultValue: `Failed to import ${failures.length} skill(s): ${formatFailures(failures, t)}`,
      }),
    };
  }

  const names = importedNames.join(', ');
  return {
    type: 'success',
    importedNames,
    message: t('settings.skillsHub.importSuccessDetailed', {
      count: importedNames.length,
      names,
      defaultValue:
        importedNames.length > 1 ? `Imported ${importedNames.length} skills: ${names}` : `Imported skill: ${names}`,
    }),
  };
};
