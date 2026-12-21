/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 *
 * REQ-052 Phase B: MCP elicitation schema parsing/validation/answer building.
 *
 * Pure functions (no React / renderer imports). Stage 1 supports a flat object
 * schema with primitive fields (string / string enum / number / integer /
 * boolean, plus email/uri/date/date-time formats). Anything outside that matrix
 * degrades the WHOLE schema to a read-only JSON preview — never a half form.
 */

import type { IMessageElicitationContent } from './chatLib';

export type ElicitationAction = 'accept' | 'decline' | 'cancel';
export type ElicitationFieldType = 'string' | 'number' | 'integer' | 'boolean';
export type ElicitationStringFormat = 'email' | 'uri' | 'date' | 'date-time';

export type ElicitationValue = string | number | boolean | undefined;
export type ElicitationValues = Record<string, ElicitationValue>;
export type ElicitationTouched = Record<string, boolean>;

export type ElicitationField = {
  key: string;
  type: ElicitationFieldType;
  label: string;
  description?: string;
  required: boolean;
  defaultValue?: string | number | boolean;
  enumValues?: string[];
  format?: ElicitationStringFormat;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
};

export type ElicitationSchemaParseResult = {
  supported: boolean;
  fields: ElicitationField[];
  raw: unknown;
};

export type BuildElicitationContentResult = {
  content: Record<string, unknown>;
  errors: Record<string, string>;
};

export type ElicitationAnswerRequest =
  | { action: 'accept'; content: Record<string, unknown> }
  | { action: 'decline' }
  | { action: 'cancel' };

const UNSUPPORTED_KEYWORDS = ['oneOf', 'anyOf', 'allOf', '$ref', 'not', 'if', 'then', 'else', 'const'];
const SUPPORTED_FORMATS = new Set<string>(['email', 'uri', 'date', 'date-time']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

const toNonEmptyString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const toNonNegativeInt = (value: unknown): number | undefined =>
  isFiniteNumber(value) && value >= 0 ? Math.trunc(value) : undefined;

/** Parse one property schema; returns null when unsupported (caller degrades the whole schema). */
export function parseElicitationField(key: string, schema: unknown, required = false): ElicitationField | null {
  if (!isRecord(schema)) return null;
  if (UNSUPPORTED_KEYWORDS.some((keyword) => keyword in schema)) return null;
  const type = schema.type;
  if (type !== 'string' && type !== 'number' && type !== 'integer' && type !== 'boolean') return null;

  const field: ElicitationField = {
    key,
    type,
    label: toNonEmptyString(schema.title) ?? key,
    required,
  };
  const description = toNonEmptyString(schema.description);
  if (description) field.description = description;

  if (type === 'string') {
    if ('enum' in schema && schema.enum !== undefined) {
      if (
        !Array.isArray(schema.enum) ||
        schema.enum.length === 0 ||
        !schema.enum.every((item) => typeof item === 'string')
      ) {
        return null;
      }
      field.enumValues = schema.enum as string[];
      if (typeof schema.default === 'string' && field.enumValues.includes(schema.default)) {
        field.defaultValue = schema.default;
      }
      return field;
    }
    if (typeof schema.format === 'string' && SUPPORTED_FORMATS.has(schema.format)) {
      field.format = schema.format as ElicitationStringFormat;
    }
    const minLength = toNonNegativeInt(schema.minLength);
    if (minLength !== undefined) field.minLength = minLength;
    const maxLength = toNonNegativeInt(schema.maxLength);
    if (maxLength !== undefined) field.maxLength = maxLength;
    if (typeof schema.default === 'string') field.defaultValue = schema.default;
    return field;
  }

  if (type === 'number' || type === 'integer') {
    if (isFiniteNumber(schema.minimum)) field.minimum = schema.minimum;
    if (isFiniteNumber(schema.maximum)) field.maximum = schema.maximum;
    if (isFiniteNumber(schema.default) && (type !== 'integer' || Number.isInteger(schema.default))) {
      field.defaultValue = schema.default;
    }
    return field;
  }

  if (typeof schema.default === 'boolean') field.defaultValue = schema.default;
  return field;
}

/**
 * Parse the MCP `requestedSchema`. A schema that is absent/null/`{}` yields a
 * supported, field-less form (accept sends `{}`). Any unsupported property
 * degrades the whole schema to a read-only preview.
 */
export function parseElicitationSchema(schema: unknown): ElicitationSchemaParseResult {
  if (schema === undefined || schema === null) return { supported: true, fields: [], raw: schema };
  if (!isRecord(schema)) return { supported: false, fields: [], raw: schema };
  if (UNSUPPORTED_KEYWORDS.some((keyword) => keyword in schema)) {
    return { supported: false, fields: [], raw: schema };
  }
  if ('type' in schema && schema.type !== 'object') return { supported: false, fields: [], raw: schema };

  const properties = schema.properties;
  if (properties !== undefined && properties !== null && !isRecord(properties)) {
    return { supported: false, fields: [], raw: schema };
  }

  let requiredKeys: string[] = [];
  if (schema.required !== undefined) {
    if (!Array.isArray(schema.required) || !schema.required.every((item) => typeof item === 'string')) {
      return { supported: false, fields: [], raw: schema };
    }
    requiredKeys = schema.required as string[];
  }
  const requiredSet = new Set(requiredKeys);

  const fields: ElicitationField[] = [];
  if (isRecord(properties)) {
    for (const [key, propertySchema] of Object.entries(properties)) {
      const field = parseElicitationField(key, propertySchema, requiredSet.has(key));
      if (!field) return { supported: false, fields: [], raw: schema };
      fields.push(field);
    }
  }
  return { supported: true, fields, raw: schema };
}

function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isValidUri(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol.length > 1;
  } catch {
    return false;
  }
}

function isValidDateTime(value: string): boolean {
  return value.includes('T') && Number.isFinite(Date.parse(value));
}

/** Client-side convenience validation. Returns an i18n key, or null when valid. */
export function validateElicitationValue(field: ElicitationField, value: ElicitationValue): string | null {
  // Booleans are always set (the Switch state defaults to `default ?? false`).
  if (field.type === 'boolean') return null;

  const empty = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  if (empty) return field.required ? 'messages.elicitation.requiredError' : null;

  if (field.type === 'number' || field.type === 'integer') {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return field.type === 'integer' ? 'messages.elicitation.invalidInteger' : 'messages.elicitation.invalidNumber';
    }
    if (field.type === 'integer' && !Number.isInteger(value)) return 'messages.elicitation.invalidInteger';
    if (field.minimum !== undefined && value < field.minimum) return 'messages.elicitation.min';
    if (field.maximum !== undefined && value > field.maximum) return 'messages.elicitation.max';
    return null;
  }

  if (typeof value !== 'string') return 'messages.elicitation.invalidValue';
  const trimmed = value.trim();
  if (field.enumValues && !field.enumValues.includes(value)) return 'messages.elicitation.invalidOption';
  if (field.minLength !== undefined && value.length < field.minLength) return 'messages.elicitation.minLength';
  if (field.maxLength !== undefined && value.length > field.maxLength) return 'messages.elicitation.maxLength';
  if (field.format === 'email' && !EMAIL_RE.test(trimmed)) return 'messages.elicitation.invalidEmail';
  if (field.format === 'uri' && !isValidUri(trimmed)) return 'messages.elicitation.invalidUri';
  if (field.format === 'date' && !isValidDate(trimmed)) return 'messages.elicitation.invalidDate';
  if (field.format === 'date-time' && !isValidDateTime(trimmed)) return 'messages.elicitation.invalidDateTime';
  return null;
}

/** Initial controlled values for the form (defaults applied, boolean defaults false). */
export function getInitialElicitationValues(fields: ElicitationField[]): ElicitationValues {
  const values: ElicitationValues = {};
  for (const field of fields) {
    if (field.type === 'boolean') {
      values[field.key] = typeof field.defaultValue === 'boolean' ? field.defaultValue : false;
    } else if (field.type === 'string') {
      values[field.key] = typeof field.defaultValue === 'string' ? field.defaultValue : '';
    } else {
      values[field.key] = typeof field.defaultValue === 'number' ? field.defaultValue : undefined;
    }
  }
  return values;
}

/**
 * Assemble the `accept` content object:
 *  - only touched / valued / defaulted keys (required booleans always written);
 *  - empty optional values are omitted; required empties report an error;
 *  - invalid values report an error and are omitted;
 *  - no fields → `{}`.
 */
export function buildElicitationContent(
  fields: ElicitationField[],
  values: ElicitationValues,
  touched: ElicitationTouched
): BuildElicitationContentResult {
  const content: Record<string, unknown> = {};
  const errors: Record<string, string> = {};

  for (const field of fields) {
    const raw = values[field.key];
    if (field.type === 'boolean') {
      const effective =
        typeof raw === 'boolean' ? raw : typeof field.defaultValue === 'boolean' ? field.defaultValue : false;
      const include = touched[field.key] === true || field.required || field.defaultValue !== undefined;
      if (include) content[field.key] = effective;
      continue;
    }
    const empty = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '');
    if (empty) {
      if (field.required) errors[field.key] = 'messages.elicitation.requiredError';
      continue;
    }
    const error = validateElicitationValue(field, raw);
    if (error) {
      errors[field.key] = error;
      continue;
    }
    content[field.key] = raw;
  }

  return { content, errors };
}

/** Request body for the answer endpoint: accept carries `content`, decline/cancel never do. */
export function buildElicitationAnswer(
  action: ElicitationAction,
  content?: Record<string, unknown>
): ElicitationAnswerRequest {
  if (action === 'accept') return { action: 'accept', content: content ?? {} };
  return { action };
}

/** Safe pretty JSON for the degraded read-only preview. */
export function stringifySchema(raw: unknown): string {
  if (raw === undefined) return '';
  try {
    const json = JSON.stringify(raw, null, 2);
    return typeof json === 'string' ? json : String(raw);
  } catch {
    return String(raw);
  }
}

/** Long server message: > 12 lines or > 800 chars collapses behind a toggle. */
export function isLongMessage(text: string): boolean {
  return text.split('\n').length > 12 || text.length > 800;
}

/** Long schema JSON: > 6 lines or > 280 chars collapses behind a toggle. */
export function isLongSchemaJson(json: string): boolean {
  return json.split('\n').length > 6 || json.length > 280;
}

/** Tolerant wire → message content normalization (missing fields degrade in the card). */
export function normalizeElicitationContent(raw: unknown): IMessageElicitationContent {
  const record = isRecord(raw) ? raw : {};
  const normalized: IMessageElicitationContent = {
    session_id: typeof record.session_id === 'string' ? record.session_id : '',
    request_id: typeof record.request_id === 'string' ? record.request_id : '',
    server: typeof record.server === 'string' ? record.server : '',
    message: typeof record.message === 'string' ? record.message : '',
    requested_schema: record.requested_schema,
  };
  if (record.expired === true) normalized.expired = true;
  return normalized;
}

/** HTTP statuses that mean the elicitation is no longer pending (expired/already handled). */
export function isElicitationExpiredStatus(status: unknown): boolean {
  return status === 404 || status === 409 || status === 410;
}
