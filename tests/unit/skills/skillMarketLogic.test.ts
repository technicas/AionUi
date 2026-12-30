import { describe, expect, it } from 'vitest';
import {
  deriveSkillMarketRowState,
  filterSkillMarketItems,
  formatSkillBytes,
  getImportedSkillUrlNames,
  getSkillMarketSourceLink,
  isSkillMarketItemUpdateAvailable,
  MAX_SKILL_IMPORT_URL_LENGTH,
  skillMarketItemKey,
  skillMarketSourceSeparator,
  skillSourceKindKey,
  stripUrlProtocol,
  validateSkillImportUrl,
} from '@/renderer/pages/settings/SkillsSettings/skillMarket/skillMarketLogic';
import type { SkillMarketItem } from '@/renderer/pages/settings/SkillsSettings/skillMarket/skillMarketTypes';

const item = (overrides: Partial<SkillMarketItem> = {}): SkillMarketItem => ({
  name: 'pdf',
  description: 'PDF toolkit',
  source: 'anthropics-skills',
  source_name: 'Anthropic Skills',
  source_kind: 'official',
  url: 'https://github.com/anthropics/skills/tree/main/skills/pdf',
  repo_url: 'https://github.com/anthropics/skills',
  path: 'skills/pdf',
  version: '1.0.0',
  license: 'Apache-2.0',
  stars: null,
  installed: false,
  installed_version: null,
  has_scripts: false,
  source_ref: 'main@abc123def456',
  ...overrides,
});

describe('validateSkillImportUrl (design §3.2)', () => {
  it('treats empty / whitespace as empty (no error, submit disabled)', () => {
    expect(validateSkillImportUrl('')).toEqual({ status: 'empty' });
    expect(validateSkillImportUrl('   \n ')).toEqual({ status: 'empty' });
  });

  it.each([
    'https://github.com/owner/repo',
    'https://github.com/owner/repo/',
    'https://github.com/owner/repo.git',
    'https://github.com/owner/repo/tree/main',
    'https://github.com/owner/repo/tree/release-1.2',
    'https://www.github.com/owner/repo',
    'https://github.com:443/owner/repo',
    'https://example.com/skills/demo.zip',
    'https://example.com/skills/demo/SKILL.md',
  ])('accepts valid link %s', (url) => {
    expect(validateSkillImportUrl(url)).toEqual({ status: 'valid', url });
  });

  it('rejects links longer than the frontend limit first', () => {
    const url = `https://example.com/${'a'.repeat(MAX_SKILL_IMPORT_URL_LENGTH)}`;
    expect(validateSkillImportUrl(url)).toEqual({
      status: 'invalid',
      errorKey: 'settings.skillsHub.urlImportErrorTooLong',
    });
  });

  it.each([
    'http://github.com/owner/repo',
    'ftp://example.com/skill.zip',
    'file:///etc/passwd',
    'git@github.com:owner/repo.git',
    'ssh://github.com/owner/repo',
    'github.com/owner/repo',
  ])('rejects non-https link %s with the https error', (url) => {
    expect(validateSkillImportUrl(url)).toEqual({
      status: 'invalid',
      errorKey: 'settings.skillsHub.urlImportErrorHttps',
    });
  });

  it.each([
    'https://user:pass@github.com/owner/repo',
    'https://user@github.com/owner/repo',
    'https://github.com:8443/owner/repo',
    'https://',
    'https://exa mple.com/skill.zip',
  ])('rejects invalid/credential/non-443 link %s', (url) => {
    expect(validateSkillImportUrl(url)).toEqual({
      status: 'invalid',
      errorKey: 'settings.skillsHub.urlImportErrorInvalid',
    });
  });

  it.each([
    'https://192.168.1.1/skill.zip',
    'https://127.0.0.1/skill.zip',
    'https://100.64.0.1/skill.zip',
    'https://8.8.8.8/skill.zip',
    'https://[::1]/skill.zip',
    'https://localhost/skill.zip',
    'https://intranet/skill',
    'https://printer.local/skill.zip',
    'https://api.internal/skill.zip',
    'https://x.home.arpa/skill.zip',
    'https://app.localhost/skill.zip',
  ])('rejects private/local/reserved target %s', (url) => {
    expect(validateSkillImportUrl(url)).toEqual({
      status: 'invalid',
      errorKey: 'settings.skillsHub.urlImportErrorPrivateHost',
    });
  });

  it.each([
    'https://localhost./skill.zip',
    'https://foo.local./skill.zip',
    'https://api.internal./skill.zip',
    'https://printer.home.arpa./skill.zip',
  ])('rejects trailing-dot private hosts %s', (url) => {
    expect(validateSkillImportUrl(url)).toEqual({
      status: 'invalid',
      errorKey: 'settings.skillsHub.urlImportErrorPrivateHost',
    });
  });

  it('accepts a trailing-dot public host and keeps the original URL', () => {
    expect(validateSkillImportUrl('https://example.com./skill.zip')).toEqual({
      status: 'valid',
      url: 'https://example.com./skill.zip',
    });
  });

  it.each([
    'https://github.com/owner',
    'https://github.com/owner/repo/tree',
    'https://github.com/owner/repo/tree/main/skills/pdf',
    'https://github.com/owner/repo/issues/1',
    'https://github.com/owner/repo/blob/main/SKILL.md',
    'https://github.com/bad%20owner/repo',
  ])('rejects unsupported GitHub shapes %s', (url) => {
    expect(validateSkillImportUrl(url)).toEqual({
      status: 'invalid',
      errorKey: 'settings.skillsHub.urlImportErrorUnsupportedUrl',
    });
  });
});

describe('skill market row state & updatability', () => {
  it('derives all six row states', () => {
    expect(deriveSkillMarketRowState(item(), undefined)).toBe('not_installed');
    expect(deriveSkillMarketRowState(item(), { status: 'installing' })).toBe('installing');
    expect(deriveSkillMarketRowState(item(), { status: 'uninstalling' })).toBe('uninstalling');
    expect(deriveSkillMarketRowState(item(), { status: 'failed', error: 'x' })).toBe('install_failed');
    expect(deriveSkillMarketRowState(item({ installed: true, installed_version: '1.0.0' }), undefined)).toBe(
      'installed'
    );
    expect(
      deriveSkillMarketRowState(item({ installed: true, version: '2.0.0', installed_version: '1.0.0' }), undefined)
    ).toBe('update_available');
  });

  it('only reports update_available when both versions are present and differ', () => {
    expect(
      isSkillMarketItemUpdateAvailable(item({ installed: true, version: '2.0.0', installed_version: '1.0.0' }))
    ).toBe(true);
    expect(
      isSkillMarketItemUpdateAvailable(item({ installed: true, version: '1.0.0', installed_version: '1.0.0' }))
    ).toBe(false);
    expect(isSkillMarketItemUpdateAvailable(item({ installed: true, version: '2.0.0', installed_version: null }))).toBe(
      false
    );
    expect(isSkillMarketItemUpdateAvailable(item({ installed: true, version: null, installed_version: '1.0.0' }))).toBe(
      false
    );
    expect(
      isSkillMarketItemUpdateAvailable(item({ installed: false, version: '2.0.0', installed_version: '1.0.0' }))
    ).toBe(false);
  });

  it('uses source + name as the stable key (same name across sources differs)', () => {
    expect(skillMarketItemKey(item())).toBe('anthropics-skills:pdf');
    expect(skillMarketItemKey(item({ source: 'obra-superpowers' }))).toBe('obra-superpowers:pdf');
  });
});

describe('skill market client-side filters', () => {
  const items = [
    item({ name: 'pdf', description: 'PDF toolkit', source: 'anthropics-skills', installed: false }),
    item({
      name: 'officecli-docx',
      description: 'Word documents',
      source: 'anthropics-skills',
      repo_url: 'https://github.com/anthropics/skills',
      installed: true,
      installed_version: '1.0.0',
    }),
    item({ name: 'ui-ux-pro-max', description: 'Design helper', source: 'obra-superpowers', installed: false }),
  ];

  it('filters by query (name or description, case-insensitive)', () => {
    expect(filterSkillMarketItems(items, { query: 'PDF', source: '', installed: 'all' }).map((i) => i.name)).toEqual([
      'pdf',
    ]);
    expect(
      filterSkillMarketItems(items, { query: 'documents', source: '', installed: 'all' }).map((i) => i.name)
    ).toEqual(['officecli-docx']);
  });

  it('filters by source and installed state, combined with query', () => {
    expect(
      filterSkillMarketItems(items, { query: '', source: 'obra-superpowers', installed: 'all' }).map((i) => i.name)
    ).toEqual(['ui-ux-pro-max']);
    expect(filterSkillMarketItems(items, { query: '', source: '', installed: 'installed' }).map((i) => i.name)).toEqual(
      ['officecli-docx']
    );
    expect(
      filterSkillMarketItems(items, { query: '', source: '', installed: 'not_installed' }).map((i) => i.name)
    ).toEqual(['pdf', 'ui-ux-pro-max']);
    expect(
      filterSkillMarketItems(items, { query: 'pdf', source: 'anthropics-skills', installed: 'not_installed' }).map(
        (i) => i.name
      )
    ).toEqual(['pdf']);
    expect(filterSkillMarketItems(items, { query: 'pdf', source: 'obra-superpowers', installed: 'all' })).toEqual([]);
  });
});

describe('market helpers', () => {
  it('maps source_kind to i18n keys and skips unknown kinds', () => {
    expect(skillSourceKindKey('official')).toBe('settings.skillsHub.marketKindOfficial');
    expect(skillSourceKindKey('community')).toBe('settings.skillsHub.marketKindCommunity');
    expect(skillSourceKindKey('security')).toBe('settings.skillsHub.marketKindSecurity');
    expect(skillSourceKindKey('other')).toBeNull();
    expect(skillSourceKindKey(undefined)).toBeNull();
  });

  it('formats source link, protocol stripping, separators and bytes', () => {
    expect(getSkillMarketSourceLink(item())).toBe('https://github.com/anthropics/skills/tree/main/skills/pdf');
    expect(getSkillMarketSourceLink(item({ url: '', repo_url: 'https://github.com/a/b' }))).toBe(
      'https://github.com/a/b'
    );
    expect(stripUrlProtocol('https://github.com/a/b')).toBe('github.com/a/b');
    expect(stripUrlProtocol('http://example.com/x')).toBe('example.com/x');
    expect(skillMarketSourceSeparator('zh-CN')).toBe('、');
    expect(skillMarketSourceSeparator('zh-TW')).toBe('、');
    expect(skillMarketSourceSeparator('en-US')).toBe(', ');
    expect(formatSkillBytes(512)).toBe('512 B');
    expect(formatSkillBytes(1536)).toBe('1.5 KB');
    expect(formatSkillBytes(12 * 1024 * 1024)).toBe('12 MB');
    expect(formatSkillBytes(undefined)).toBeNull();
  });

  it('extracts imported skill names with skill_names > skill_name > skills[] fallback', () => {
    expect(getImportedSkillUrlNames({ skill_names: ['a', 'b'], skill_name: 'a' })).toEqual(['a', 'b']);
    expect(getImportedSkillUrlNames({ skill_name: 'a' })).toEqual(['a']);
    expect(getImportedSkillUrlNames({ skills: [{ name: 'a', has_scripts: false }] })).toEqual(['a']);
    expect(getImportedSkillUrlNames({})).toEqual([]);
  });
});
