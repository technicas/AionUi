/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LOCALES = [
  'zh-CN',
  'en-US',
  'ja-JP',
  'zh-TW',
  'ko-KR',
  'tr-TR',
  'ru-RU',
  'uk-UA',
  'pt-BR',
  'de-DE',
  'es-ES',
  'fr-FR',
  'fa-IR',
];

const LOCALES_DIR = path.resolve(process.cwd(), 'packages/desktop/src/renderer/services/i18n/locales');
const readAcp = (locale: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, locale, 'acp.json'), 'utf-8'));

const KEYS = [
  ['toolCall', 'status', 'pending'],
  ['toolCall', 'status', 'inProgress'],
  ['toolCall', 'kind', 'edit'],
  ['toolCall', 'kind', 'read'],
  ['toolCall', 'kind', 'execute'],
  ['toolCall', 'unknownFile'],
  ['toolCall', 'toolCallId'],
  ['toolCall', 'in'],
];

const lookup = (data: unknown, keyPath: string[]): unknown =>
  keyPath.reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, data);

const placeholders = (value: string): string[] =>
  [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).toSorted();

describe('acp.toolCall i18n keys (REQ-035 stage C)', () => {
  it('defines all 8 toolCall keys as non-empty strings in every locale', () => {
    for (const locale of LOCALES) {
      const acp = readAcp(locale);
      for (const keyPath of KEYS) {
        const value = lookup(acp, keyPath);
        expect(typeof value, `${locale}:${keyPath.join('.')}`).toBe('string');
        expect((value as string).trim().length, `${locale}:${keyPath.join('.')}`).toBeGreaterThan(0);
      }
    }
  });

  it('keeps interpolation placeholders consistent with en-US', () => {
    const expected: Record<string, string[]> = {
      toolCallId: ['id'],
      in: ['target'],
    };
    for (const locale of LOCALES) {
      const acp = readAcp(locale);
      for (const [key, names] of Object.entries(expected)) {
        const value = lookup(acp, ['toolCall', key]) as string;
        expect(placeholders(value), `${locale}:${key}`).toEqual(names);
      }
      for (const keyPath of KEYS) {
        const leaf = keyPath[keyPath.length - 1];
        if (leaf in expected) continue;
        const value = lookup(acp, keyPath) as string;
        expect(value, `${locale}:${keyPath.join('.')}`).not.toMatch(/\{\{\w+\}\}/);
      }
    }
  });

  it('keeps English source wording unchanged in en-US', () => {
    const acp = readAcp('en-US');
    expect(lookup(acp, ['toolCall', 'status', 'pending'])).toBe('Pending');
    expect(lookup(acp, ['toolCall', 'status', 'inProgress'])).toBe('In Progress');
    expect(lookup(acp, ['toolCall', 'kind', 'edit'])).toBe('File Edit');
    expect(lookup(acp, ['toolCall', 'kind', 'read'])).toBe('File Read');
    expect(lookup(acp, ['toolCall', 'kind', 'execute'])).toBe('Shell Command');
    expect(lookup(acp, ['toolCall', 'unknownFile'])).toBe('Unknown file');
    expect(lookup(acp, ['toolCall', 'toolCallId'])).toBe('Tool Call ID: {{id}}');
    expect(lookup(acp, ['toolCall', 'in'])).toBe('in {{target}}');
  });
});
