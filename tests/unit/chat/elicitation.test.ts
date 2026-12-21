/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import {
  buildElicitationAnswer,
  buildElicitationContent,
  getInitialElicitationValues,
  isElicitationExpiredStatus,
  isLongMessage,
  isLongSchemaJson,
  normalizeElicitationContent,
  parseElicitationField,
  parseElicitationSchema,
  stringifySchema,
  validateElicitationValue,
  type ElicitationField,
} from '../../../packages/desktop/src/common/chat/elicitation';

describe('parseElicitationSchema (supported matrix)', () => {
  it('treats absent/null/empty/object-without-properties schemas as supported empty forms', () => {
    for (const schema of [undefined, null, {}, { type: 'object' }, { type: 'object', properties: {} }]) {
      const parsed = parseElicitationSchema(schema);
      expect(parsed.supported).toBe(true);
      expect(parsed.fields).toEqual([]);
    }
  });

  it('accepts a flat object schema without an explicit type when properties exist', () => {
    const parsed = parseElicitationSchema({ properties: { name: { type: 'string' } } });
    expect(parsed.supported).toBe(true);
    expect(parsed.fields).toHaveLength(1);
    expect(parsed.fields[0].key).toBe('name');
  });

  it('parses all supported primitive types, enums, formats, defaults and constraints', () => {
    const parsed = parseElicitationSchema({
      type: 'object',
      required: ['choice', 'count', 'flag'],
      properties: {
        name: {
          type: 'string',
          title: 'App name',
          description: 'The application',
          minLength: 2,
          maxLength: 20,
          default: 'Notepad',
        },
        email: { type: 'string', format: 'email' },
        site: { type: 'string', format: 'uri' },
        day: { type: 'string', format: 'date' },
        at: { type: 'string', format: 'date-time' },
        unknownFormat: { type: 'string', format: 'uuid' },
        choice: { type: 'string', enum: ['a', 'b'], default: 'b' },
        ratio: { type: 'number', minimum: 0.5, maximum: 2.5, default: 1.5 },
        count: { type: 'integer', minimum: 1, maximum: 5, default: 3 },
        flag: { type: 'boolean', default: true },
      },
    });
    expect(parsed.supported).toBe(true);
    const byKey = Object.fromEntries(parsed.fields.map((field) => [field.key, field]));
    expect(byKey.name).toMatchObject({
      type: 'string',
      label: 'App name',
      description: 'The application',
      required: false,
      minLength: 2,
      maxLength: 20,
      defaultValue: 'Notepad',
    });
    expect(byKey.email.format).toBe('email');
    expect(byKey.site.format).toBe('uri');
    expect(byKey.day.format).toBe('date');
    expect(byKey.at.format).toBe('date-time');
    expect(byKey.unknownFormat.format).toBeUndefined();
    expect(byKey.choice).toMatchObject({ enumValues: ['a', 'b'], defaultValue: 'b', required: true });
    expect(byKey.ratio).toMatchObject({ type: 'number', minimum: 0.5, maximum: 2.5, defaultValue: 1.5 });
    expect(byKey.count).toMatchObject({ type: 'integer', minimum: 1, maximum: 5, defaultValue: 3, required: true });
    expect(byKey.flag).toMatchObject({ type: 'boolean', defaultValue: true, required: true });
  });

  it('falls back to the property key when title is absent', () => {
    const field = parseElicitationField('user_name', { type: 'string' });
    expect(field?.label).toBe('user_name');
  });

  it('ignores invalid defaults and non-finite bounds', () => {
    const field = parseElicitationField('n', {
      type: 'integer',
      default: 1.5,
      minimum: Number.NaN,
      maximum: Number.POSITIVE_INFINITY,
    });
    expect(field?.defaultValue).toBeUndefined();
    expect(field?.minimum).toBeUndefined();
    expect(field?.maximum).toBeUndefined();
    const enumField = parseElicitationField('e', { type: 'string', enum: ['a', 'b'], default: 'c' });
    expect(enumField?.defaultValue).toBeUndefined();
  });

  it.each([
    ['array property', { type: 'object', properties: { apps: { type: 'array', items: { type: 'string' } } } }],
    ['nested object property', { type: 'object', properties: { nested: { type: 'object', properties: {} } } }],
    ['null type', { type: 'object', properties: { x: { type: 'null' } } }],
    ['missing property type', { type: 'object', properties: { x: { description: 'no type' } } }],
    ['union type', { type: 'object', properties: { x: { type: ['string', 'number'] } } }],
    ['oneOf', { type: 'object', properties: { x: { oneOf: [{ type: 'string' }] } } }],
    ['anyOf at root', { type: 'object', anyOf: [{ type: 'object' }], properties: {} }],
    ['allOf', { type: 'object', properties: { x: { type: 'string', allOf: [] } } }],
    ['$ref', { type: 'object', properties: { x: { $ref: '#/defs/a' } } }],
    ['not', { type: 'object', properties: { x: { type: 'string', not: { const: 'a' } } } }],
    ['if/then', { type: 'object', if: {}, properties: {} }],
    ['non-string enum', { type: 'object', properties: { x: { type: 'string', enum: ['a', 1] } } }],
    ['empty enum', { type: 'object', properties: { x: { type: 'string', enum: [] } } }],
    ['non-object properties', { type: 'object', properties: 'nope' }],
    ['non-array required', { type: 'object', required: 'name', properties: { name: { type: 'string' } } }],
    ['non-string required entry', { type: 'object', required: [1], properties: { name: { type: 'string' } } }],
    ['non-object root type', { type: 'string' }],
    ['non-record schema', 'string-schema'],
    ['array schema', []],
  ])('degrades the whole schema for %s', (_label, schema) => {
    const parsed = parseElicitationSchema(schema);
    expect(parsed.supported).toBe(false);
    expect(parsed.fields).toEqual([]);
    expect(parsed.raw).toBe(schema);
  });
});

describe('validateElicitationValue', () => {
  const stringField: ElicitationField = { key: 's', type: 'string', label: 's', required: true };

  it('requires a non-empty trimmed value for required string fields', () => {
    expect(validateElicitationValue(stringField, '')).toBe('messages.elicitation.requiredError');
    expect(validateElicitationValue(stringField, '   ')).toBe('messages.elicitation.requiredError');
    expect(validateElicitationValue(stringField, undefined)).toBe('messages.elicitation.requiredError');
    expect(validateElicitationValue({ ...stringField, required: false }, '')).toBeNull();
    expect(validateElicitationValue(stringField, 'ok')).toBeNull();
  });

  it('validates string formats', () => {
    expect(validateElicitationValue({ ...stringField, format: 'email' }, 'a@b.co')).toBeNull();
    expect(validateElicitationValue({ ...stringField, format: 'email' }, 'not-an-email')).toBe(
      'messages.elicitation.invalidEmail'
    );
    expect(validateElicitationValue({ ...stringField, format: 'uri' }, 'https://example.com/x')).toBeNull();
    expect(validateElicitationValue({ ...stringField, format: 'uri' }, 'not a url')).toBe(
      'messages.elicitation.invalidUri'
    );
    expect(validateElicitationValue({ ...stringField, format: 'date' }, '2026-12-21')).toBeNull();
    expect(validateElicitationValue({ ...stringField, format: 'date' }, '2026-02-30')).toBe(
      'messages.elicitation.invalidDate'
    );
    expect(validateElicitationValue({ ...stringField, format: 'date' }, '12/21/2026')).toBe(
      'messages.elicitation.invalidDate'
    );
    expect(validateElicitationValue({ ...stringField, format: 'date-time' }, '2026-12-21T10:30:00Z')).toBeNull();
    expect(validateElicitationValue({ ...stringField, format: 'date-time' }, '2026-12-21 10:30')).toBe(
      'messages.elicitation.invalidDateTime'
    );
  });

  it('validates minLength/maxLength and enum membership', () => {
    expect(validateElicitationValue({ ...stringField, minLength: 3 }, 'ab')).toBe('messages.elicitation.minLength');
    expect(validateElicitationValue({ ...stringField, maxLength: 3 }, 'abcd')).toBe('messages.elicitation.maxLength');
    expect(validateElicitationValue({ ...stringField, enumValues: ['a', 'b'] }, 'c')).toBe(
      'messages.elicitation.invalidOption'
    );
    expect(validateElicitationValue({ ...stringField, enumValues: ['a', 'b'] }, 'a')).toBeNull();
  });

  it('validates numbers, integers and bounds', () => {
    const numberField: ElicitationField = {
      key: 'n',
      type: 'number',
      label: 'n',
      required: false,
      minimum: 1,
      maximum: 5,
    };
    expect(validateElicitationValue(numberField, 3)).toBeNull();
    expect(validateElicitationValue(numberField, 0)).toBe('messages.elicitation.min');
    expect(validateElicitationValue(numberField, 6)).toBe('messages.elicitation.max');
    expect(validateElicitationValue(numberField, Number.NaN)).toBe('messages.elicitation.invalidNumber');
    expect(validateElicitationValue({ ...numberField, type: 'integer' }, 1.5)).toBe(
      'messages.elicitation.invalidInteger'
    );
    expect(validateElicitationValue({ ...numberField, type: 'integer' }, 2)).toBeNull();
  });

  it('always accepts booleans (implicit default false)', () => {
    const boolField: ElicitationField = { key: 'b', type: 'boolean', label: 'b', required: true };
    expect(validateElicitationValue(boolField, undefined)).toBeNull();
    expect(validateElicitationValue(boolField, false)).toBeNull();
    expect(validateElicitationValue(boolField, true)).toBeNull();
  });
});

describe('buildElicitationContent', () => {
  const fields: ElicitationField[] = [
    { key: 'name', type: 'string', label: 'Name', required: true },
    { key: 'note', type: 'string', label: 'Note', required: false },
    { key: 'count', type: 'integer', label: 'Count', required: false, minimum: 1, maximum: 5 },
    { key: 'flag', type: 'boolean', label: 'Flag', required: true, defaultValue: true },
    { key: 'optFlag', type: 'boolean', label: 'Opt flag', required: false },
  ];

  it('returns an empty object for a field-less schema', () => {
    expect(buildElicitationContent([], {}, {})).toEqual({ content: {}, errors: {} });
  });

  it('omits empty optional values, includes required booleans and touched/defaulted keys', () => {
    const result = buildElicitationContent(fields, { name: 'App', note: '', count: 2, flag: true, optFlag: false }, {});
    expect(result.errors).toEqual({});
    expect(result.content).toEqual({ name: 'App', count: 2, flag: true });
  });

  it('includes a touched optional boolean even when false; required boolean defaults false without a default', () => {
    const booleanFields: ElicitationField[] = [
      { key: 'req', type: 'boolean', label: 'req', required: true },
      { key: 'opt', type: 'boolean', label: 'opt', required: false },
    ];
    const untouched = buildElicitationContent(booleanFields, {}, {});
    expect(untouched.content).toEqual({ req: false });
    const touchedOpt = buildElicitationContent(booleanFields, {}, { opt: true });
    expect(touchedOpt.content).toEqual({ req: false, opt: false });
  });

  it('reports required empties and invalid values in errors and omits them from content', () => {
    const result = buildElicitationContent(fields, { name: '   ', note: '', count: 9, flag: true, optFlag: false }, {});
    expect(result.errors).toEqual({
      name: 'messages.elicitation.requiredError',
      count: 'messages.elicitation.max',
    });
    expect(result.content).toEqual({ flag: true });
  });

  it('prefills defaults via getInitialElicitationValues', () => {
    const initial = getInitialElicitationValues([
      { key: 'a', type: 'string', label: 'a', required: false, defaultValue: 'x' },
      { key: 'b', type: 'number', label: 'b', required: false, defaultValue: 2 },
      { key: 'c', type: 'boolean', label: 'c', required: false, defaultValue: true },
      { key: 'd', type: 'boolean', label: 'd', required: false },
      { key: 'e', type: 'integer', label: 'e', required: false },
    ]);
    expect(initial).toEqual({ a: 'x', b: 2, c: true, d: false, e: undefined });
  });
});

describe('helpers', () => {
  it('buildElicitationAnswer carries content only for accept', () => {
    expect(buildElicitationAnswer('accept', { a: 1 })).toEqual({ action: 'accept', content: { a: 1 } });
    expect(buildElicitationAnswer('accept')).toEqual({ action: 'accept', content: {} });
    const decline = buildElicitationAnswer('decline');
    const cancel = buildElicitationAnswer('cancel');
    expect(decline).toEqual({ action: 'decline' });
    expect(cancel).toEqual({ action: 'cancel' });
    expect(decline).not.toHaveProperty('content');
    expect(cancel).not.toHaveProperty('content');
  });

  it('stringifySchema pretty-prints and degrades safely', () => {
    expect(stringifySchema({ type: 'object' })).toBe('{\n  "type": "object"\n}');
    expect(stringifySchema(undefined)).toBe('');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(typeof stringifySchema(circular)).toBe('string');
  });

  it('detects long messages and long schema JSON', () => {
    expect(isLongMessage('a\nb')).toBe(false);
    expect(isLongMessage(Array.from({ length: 13 }, () => 'x').join('\n'))).toBe(true);
    expect(isLongMessage('x'.repeat(800))).toBe(false);
    expect(isLongMessage('x'.repeat(801))).toBe(true);
    expect(isLongSchemaJson('{\n  "a": 1\n}')).toBe(false);
    expect(isLongSchemaJson(Array.from({ length: 7 }, () => 'x').join('\n'))).toBe(true);
    expect(isLongSchemaJson('x'.repeat(281))).toBe(true);
  });

  it('normalizes tolerant wire content', () => {
    expect(
      normalizeElicitationContent({
        session_id: 's',
        request_id: 'elicit-1',
        server: 'aionui-cua',
        message: 'Allow?',
        requested_schema: { type: 'object' },
      })
    ).toEqual({
      session_id: 's',
      request_id: 'elicit-1',
      server: 'aionui-cua',
      message: 'Allow?',
      requested_schema: { type: 'object' },
    });
    expect(normalizeElicitationContent(null)).toEqual({
      session_id: '',
      request_id: '',
      server: '',
      message: '',
      requested_schema: undefined,
    });
    expect(normalizeElicitationContent({ request_id: 7, server: {}, message: null })).toMatchObject({
      request_id: '',
      server: '',
      message: '',
    });
    expect(normalizeElicitationContent({ request_id: 'elicit-2', expired: true }).expired).toBe(true);
    expect(normalizeElicitationContent({ request_id: 'elicit-2', expired: false })).not.toHaveProperty('expired');
  });

  it('recognizes expired HTTP statuses', () => {
    expect(isElicitationExpiredStatus(404)).toBe(true);
    expect(isElicitationExpiredStatus(409)).toBe(true);
    expect(isElicitationExpiredStatus(410)).toBe(true);
    expect(isElicitationExpiredStatus(500)).toBe(false);
    expect(isElicitationExpiredStatus('410')).toBe(false);
  });
});
