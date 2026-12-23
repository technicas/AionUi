/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/** REQ-056 skills market & URL import DTOs (mirror AionCore `aionui-api-types/src/skill.rs`). */

export type SkillSourceKind = 'official' | 'community' | 'security';

export type SkillMarketItem = {
  name: string;
  description: string;
  source: string;
  source_name: string;
  source_kind: SkillSourceKind;
  url: string;
  repo_url: string;
  path: string;
  version: string | null;
  license: string | null;
  stars: number | null;
  installed: boolean;
  installed_version: string | null;
  has_scripts: boolean;
  source_ref: string | null;
};

export type SkillMarketSource = {
  id: string;
  name: string;
  kind: SkillSourceKind;
  repo_url: string;
  license: string | null;
  skill_count: number;
  fetched_at: number | null;
  stale: boolean;
  warning: string | null;
};

export type SkillMarketListResponse = {
  items: SkillMarketItem[];
  sources: SkillMarketSource[];
  fetched_at: number | null;
  stale: boolean;
  warnings: string[];
};

export type SkillMarketInstallResponse = {
  skill_name: string;
  skill_names?: string[];
  failed?: Array<{ source_name: string; code: string }>;
  source: string;
  source_url: string;
  source_path: string;
  source_ref?: string;
  version?: string;
  license?: string;
  content_sha256?: string;
  has_scripts: boolean;
  overwritten: boolean;
  installed_at: number;
};

export type SkillImportUrlItem = {
  name: string;
  source_path?: string;
  content_sha256?: string;
  has_scripts: boolean;
  version?: string;
  license?: string;
};

export type SkillImportUrlResponse = {
  skill_name?: string;
  skill_names?: string[];
  failed?: Array<{ source_name: string; code: string }>;
  source_url?: string;
  source_ref?: string;
  version?: string;
  license?: string;
  content_sha256?: string;
  skills?: SkillImportUrlItem[];
};

/** `GET /api/skills` item (REQ-056 provenance fields are optional / additive). */
export type SkillListItem = {
  name: string;
  description: string;
  location: string;
  relative_location?: string;
  is_auto_inject: boolean;
  is_custom: boolean;
  source?: 'builtin' | 'custom' | 'cron' | 'extension';
  source_url?: string;
  source_version?: string;
  content_sha256?: string;
  license?: string;
  imported_at?: number;
  has_scripts?: boolean;
  third_party?: boolean;
};

/** Import-history row (`GET /api/skills/import-history`), REQ-056 additive fields. */
export type SkillImportRecord = {
  id: string;
  operation_id: string;
  source_label: string;
  source_path?: string;
  source_name: string;
  skill_id?: string;
  skill_name?: string;
  status: 'imported' | 'failed' | 'overwritten' | string;
  error_code?: string;
  error_path?: string;
  actual_bytes?: number;
  limit_bytes?: number;
  line?: number;
  column?: number;
  source_url?: string;
  source_ref?: string;
  source_version?: string;
  content_sha256?: string;
  license?: string;
  created_at: number;
};

export type SkillImportLimits = {
  max_file_bytes: number;
  max_total_bytes: number;
};

/** `third_party === true || !!source_url` (design D7 / S5–S7). */
export const isThirdPartySkill = (skill: Pick<SkillListItem, 'third_party' | 'source_url'>): boolean =>
  skill.third_party === true || Boolean(skill.source_url);
