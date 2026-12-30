/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { SkillMarketItem, SkillSourceKind, SkillImportUrlResponse } from './skillMarketTypes';

// ---------------------------------------------------------------------------
// URL validation (design §3.2) — mirrors AionCore skill_market/fetcher.rs
// ---------------------------------------------------------------------------

export type SkillImportUrlErrorKey =
  | 'settings.skillsHub.urlImportErrorTooLong'
  | 'settings.skillsHub.urlImportErrorHttps'
  | 'settings.skillsHub.urlImportErrorInvalid'
  | 'settings.skillsHub.urlImportErrorPrivateHost'
  | 'settings.skillsHub.urlImportErrorUnsupportedUrl';

export type SkillImportUrlValidation =
  | { status: 'empty' }
  | { status: 'valid'; url: string }
  | { status: 'invalid'; errorKey: SkillImportUrlErrorKey };

export const MAX_SKILL_IMPORT_URL_LENGTH = 2048;

const IPV4_LITERAL_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const FORBIDDEN_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.home.arpa'];
const GITHUB_SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

const isValidGithubSegment = (segment: string): boolean =>
  segment.length > 0 && segment.length <= 100 && !segment.includes('..') && GITHUB_SEGMENT_RE.test(segment);

/**
 * Validate a URL import link before submitting (runs on blur/submit, never
 * while typing). Returns `empty` for blank input (no error, submit disabled),
 * `invalid` with the field-error i18n key, or `valid` with the trimmed URL.
 */
export const validateSkillImportUrl = (raw: string): SkillImportUrlValidation => {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { status: 'empty' };
  if (trimmed.length > MAX_SKILL_IMPORT_URL_LENGTH) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorTooLong' };
  }
  if (!/^https:\/\//i.test(trimmed)) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorHttps' };
  }
  if (/\s/.test(trimmed)) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorInvalid' };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorInvalid' };
  }
  if (url.protocol !== 'https:') {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorHttps' };
  }
  if (url.username || url.password) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorInvalid' };
  }
  if (url.port && url.port !== '443') {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorInvalid' };
  }
  const host = url.hostname.toLowerCase();
  if (!host) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorInvalid' };
  }
  const bareHost = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  // Every IP literal (IPv4 or IPv6, including private/reserved ranges) is rejected.
  if (IPV4_LITERAL_RE.test(bareHost) || bareHost.includes(':')) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorPrivateHost' };
  }
  // Trailing dots are equivalent in DNS (`localhost.` → `localhost`), so classify
  // on the dot-stripped host (P5-1760 ⑦). The original URL is kept untouched.
  const checkHost = bareHost.replace(/\.+$/, '');
  if (
    checkHost === 'localhost' ||
    !checkHost.includes('.') ||
    FORBIDDEN_HOST_SUFFIXES.some((suffix) => checkHost.endsWith(suffix))
  ) {
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorPrivateHost' };
  }

  let normalizedHost = host;
  while (normalizedHost.startsWith('www.')) normalizedHost = normalizedHost.slice(4);
  if (normalizedHost === 'github.com') {
    const segments = url.pathname.split('/').filter(Boolean);
    if (segments.length < 2) {
      return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorUnsupportedUrl' };
    }
    const owner = segments[0];
    const repoRaw = segments[1];
    const repo = repoRaw.endsWith('.git') ? repoRaw.slice(0, -4) : repoRaw;
    if (!isValidGithubSegment(owner) || !isValidGithubSegment(repo)) {
      return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorUnsupportedUrl' };
    }
    if (segments.length === 2) return { status: 'valid', url: trimmed };
    if (segments.length === 4 && segments[2] === 'tree' && isValidGithubSegment(segments[3])) {
      return { status: 'valid', url: trimmed };
    }
    return { status: 'invalid', errorKey: 'settings.skillsHub.urlImportErrorUnsupportedUrl' };
  }

  return { status: 'valid', url: trimmed };
};

// ---------------------------------------------------------------------------
// Market row state & filtering (design §2.3 / §2.4)
// ---------------------------------------------------------------------------

export type SkillMarketPending =
  | { status: 'installing' }
  | { status: 'uninstalling' }
  | { status: 'failed'; error: string };

export type SkillMarketRowState =
  | 'not_installed'
  | 'installing'
  | 'installed'
  | 'update_available'
  | 'uninstalling'
  | 'install_failed';

export type SkillMarketInstalledFilter = 'all' | 'installed' | 'not_installed';

export const skillMarketItemKey = (item: Pick<SkillMarketItem, 'source' | 'name'>): string =>
  `${item.source}:${item.name}`;

export const isSkillMarketItemUpdateAvailable = (item: SkillMarketItem): boolean =>
  item.installed && item.version != null && item.installed_version != null && item.installed_version !== item.version;

export const deriveSkillMarketRowState = (
  item: SkillMarketItem,
  pending: SkillMarketPending | undefined
): SkillMarketRowState => {
  if (pending?.status === 'installing') return 'installing';
  if (pending?.status === 'uninstalling') return 'uninstalling';
  if (pending?.status === 'failed') return 'install_failed';
  if (!item.installed) return 'not_installed';
  return isSkillMarketItemUpdateAvailable(item) ? 'update_available' : 'installed';
};

export const filterSkillMarketItems = (
  items: SkillMarketItem[],
  filters: { query: string; source: string; installed: SkillMarketInstalledFilter }
): SkillMarketItem[] => {
  const query = filters.query.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.source && item.source !== filters.source) return false;
    if (filters.installed === 'installed' && !item.installed) return false;
    if (filters.installed === 'not_installed' && item.installed) return false;
    if (!query) return true;
    return item.name.toLowerCase().includes(query) || (item.description ?? '').toLowerCase().includes(query);
  });
};

export const skillSourceKindKey = (
  kind: SkillSourceKind | string | undefined
):
  | 'settings.skillsHub.marketKindOfficial'
  | 'settings.skillsHub.marketKindCommunity'
  | 'settings.skillsHub.marketKindSecurity'
  | null => {
  switch (kind) {
    case 'official':
      return 'settings.skillsHub.marketKindOfficial';
    case 'community':
      return 'settings.skillsHub.marketKindCommunity';
    case 'security':
      return 'settings.skillsHub.marketKindSecurity';
    default:
      return null;
  }
};

export const skillMarketSourceSeparator = (language: string): string => (language.startsWith('zh') ? '、' : ', ');

export const getImportedSkillUrlNames = (result: SkillImportUrlResponse): string[] => {
  if (Array.isArray(result.skill_names) && result.skill_names.length > 0) return result.skill_names;
  if (result.skill_name) return [result.skill_name];
  return (result.skills ?? []).map((skill) => skill.name).filter(Boolean);
};

export const stripUrlProtocol = (url: string): string => url.replace(/^https?:\/\//i, '');

export const getSkillMarketSourceLink = (item: Pick<SkillMarketItem, 'url' | 'repo_url'>): string =>
  item.url || item.repo_url || '';

// ---------------------------------------------------------------------------
// Shared small formatting helpers (reused by the market UI and existing pages)
// ---------------------------------------------------------------------------

export const normalizeSkillTestId = (name: string): string => name.replace(/[:/\s<>"'|?*]/g, '-');

export const getSkillAvatarColorClass = (name: string): string => {
  if (!name) return 'bg-[#165DFF] text-white';
  const colors = [
    'bg-[#165DFF] text-white', // Blue
    'bg-[#00B42A] text-white', // Green
    'bg-[#722ED1] text-white', // Purple
    'bg-[#F5319D] text-white', // Pink
    'bg-[#F77234] text-white', // Orange
    'bg-[#14C9C9] text-white', // Cyan
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export const formatSkillBytes = (bytes?: number): string | null => {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return null;
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(kb >= 10 ? 0 : 1)} KB`;
};
