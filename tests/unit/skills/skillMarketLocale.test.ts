import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const localeDir = path.join(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');

const marketKeys = [
  'tabMarket',
  'marketHint',
  'marketHintNoTime',
  'marketFilterAllSources',
  'marketRefresh',
  'marketRefreshing',
  'marketFilterAll',
  'marketFilterInstalled',
  'marketFilterNotInstalled',
  'marketKindOfficial',
  'marketKindCommunity',
  'marketKindSecurity',
  'marketLoading',
  'marketEmpty',
  'marketEmptyHint',
  'marketLoadError',
  'marketLoadErrorToast',
  'marketStaleCached',
  'marketInstall',
  'marketInstalling',
  'marketUninstall',
  'marketUninstalling',
  'marketUpdate',
  'marketUpdateAvailable',
  'marketInstallFailed',
  'marketInstallSuccess',
  'marketInstallOverwritten',
  'marketInstallFailedToast',
  'marketUninstallSuccess',
  'marketUninstallFailedToast',
  'marketUninstallConfirmTitle',
  'marketUninstallConfirmContent',
  'marketOpenSource',
  'marketOpenDetails',
  'marketScriptBadge',
  'marketScriptBadgeTitle',
  'marketErrorNotFound',
  'marketErrorBuiltinConflict',
  'marketErrorFetchFailed',
  'marketErrorUnavailable',
];
const urlImportKeys = [
  'urlImportButton',
  'urlImportTitle',
  'urlImportDescription',
  'urlImportPlaceholder',
  'urlImportAction',
  'urlImportImporting',
  'urlImportOverwriteHint',
  'urlImportErrorHttps',
  'urlImportErrorInvalid',
  'urlImportErrorPrivateHost',
  'urlImportErrorUnsupportedUrl',
  'urlImportErrorTooLong',
  'urlImportSuccessTitle',
  'urlImportSuccessNote',
  'urlImportDone',
  'urlImportFailed',
  'urlImportErrorNetwork',
  'urlImportErrorTimeout',
  'urlImportErrorTooLarge',
  'urlImportErrorUnsupported',
];
const securityKeys = [
  'thirdPartyWarning',
  'installNoRunHint',
  'skillSourceLabel',
  'skillSourceThirdParty',
  'skillSourceLocal',
  'skillSourceBuiltin',
];
const newErrorCodes = ['SKILL_IMPORT_DISALLOWED_FILE_TYPE', 'SKILL_IMPORT_TOO_MANY_FILES'];
const removedKeys = ['marketOfflineCached', 'skillSourceMarket', 'skillSourceUrl', 'importHistorySourceUrl'];
const allKeys = [...marketKeys, ...urlImportKeys, ...securityKeys];

const placeholders = (value: string): string =>
  [...value.matchAll(/\{\{(\w+)\}\}/g)]
    .map((match) => match[1])
    .sort()
    .join(',');

describe('REQ-056 skills market i18n (68 keys × 13 locales)', () => {
  const localeFiles = fs
    .readdirSync(localeDir)
    .map((locale) => path.join(localeDir, locale, 'settings.json'))
    .filter((file) => fs.existsSync(file));

  const reference = JSON.parse(fs.readFileSync(path.join(localeDir, 'en-US', 'settings.json'), 'utf8'))
    .skillsHub as Record<string, unknown>;

  it('covers all 13 locales', () => {
    expect(localeFiles).toHaveLength(13);
  });

  it('defines 40 + 20 + 6 + 2 = 68 new keys in every locale with matching placeholders', () => {
    expect(allKeys).toHaveLength(66);
    for (const file of localeFiles) {
      const hub = JSON.parse(fs.readFileSync(file, 'utf8')).skillsHub as Record<string, string> & {
        importErrors: Record<string, string>;
      };
      for (const key of allKeys) {
        expect(typeof hub[key], `${file}:${key}`).toBe('string');
        expect(hub[key].trim().length, `${file}:${key}`).toBeGreaterThan(0);
        expect(placeholders(hub[key]), `${file}:${key}`).toBe(placeholders(reference[key] as string));
      }
      for (const code of newErrorCodes) {
        expect(typeof hub.importErrors?.[code], `${file}:importErrors.${code}`).toBe('string');
        expect(hub.importErrors[code].trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('defines importHistoryUrlSource in every locale (P5-1760)', () => {
    for (const file of localeFiles) {
      const hub = JSON.parse(fs.readFileSync(file, 'utf8')).skillsHub as Record<string, unknown>;
      const value = hub.importHistoryUrlSource;
      expect(typeof value, `${file}:importHistoryUrlSource`).toBe('string');
      expect((value as string).trim().length, `${file}:importHistoryUrlSource`).toBeGreaterThan(0);
    }
  });

  it('never contains the removed {{source}} placeholder', () => {
    for (const file of localeFiles) {
      const hub = JSON.parse(fs.readFileSync(file, 'utf8')).skillsHub as Record<string, string>;
      for (const key of allKeys) {
        expect(hub[key], `${file}:${key}`).not.toContain('{{source}}');
      }
    }
  });

  it('does not redefine any removed v1.0 key and keeps the reused keys intact', () => {
    for (const file of localeFiles) {
      const hub = JSON.parse(fs.readFileSync(file, 'utf8')).skillsHub as Record<string, unknown>;
      for (const key of removedKeys) {
        expect(hub, `${file}:${key}`).not.toHaveProperty(key);
      }
      for (const key of [
        'tabCustom',
        'tabOfficial',
        'importSuccessDetailed',
        'importHistoryTitle',
        'noSearchResults',
      ]) {
        expect(hub, `${file}:${key}`).toHaveProperty(key);
      }
    }
  });

  it('zh-CN and en-US carry the design copy for key anchors', () => {
    const zh = JSON.parse(fs.readFileSync(path.join(localeDir, 'zh-CN', 'settings.json'), 'utf8')).skillsHub;
    const en = JSON.parse(fs.readFileSync(path.join(localeDir, 'en-US', 'settings.json'), 'utf8')).skillsHub;
    expect(zh.tabMarket).toBe('技能市场');
    expect(en.tabMarket).toBe('Skills Market');
    expect(zh.marketInstallSuccess).toBe('已安装技能：{{name}}');
    expect(en.marketInstallOverwritten).toBe('Updated skill: {{name}}');
    expect(zh.urlImportErrorHttps).toBe('仅支持 https:// 链接（默认端口 443）');
    expect(en.marketScriptBadge).toBe('Includes scripts');
    expect(zh.skillSourceThirdParty).toBe('第三方');
    expect(en.importErrors.SKILL_IMPORT_TOO_MANY_FILES).toBe('The skill contains too many files.');
  });

  it('regenerated i18n key types include the REQ-056 keys', () => {
    const dts = fs.readFileSync(
      path.join(process.cwd(), 'packages/desktop/src/renderer/services/i18n/i18n-keys.d.ts'),
      'utf8'
    );
    for (const key of [
      'settings.skillsHub.tabMarket',
      'settings.skillsHub.marketStaleCached',
      'settings.skillsHub.urlImportErrorUnsupportedUrl',
      'settings.skillsHub.skillSourceThirdParty',
      'settings.skillsHub.importErrors.SKILL_IMPORT_DISALLOWED_FILE_TYPE',
      'settings.skillsHub.importErrors.SKILL_IMPORT_TOO_MANY_FILES',
    ]) {
      expect(dts).toContain(`'${key}'`);
    }
  });
});
