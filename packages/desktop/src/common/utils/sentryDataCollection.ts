/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Sentry JS SDK v11 (shipped via @sentry/electron v8) replaces `sendDefaultPii`
 * with `dataCollection` and defaults to broader collection than v10
 * (`userInfo` = true, cookies/http bodies/genAI/databaseQueryData/queues = true).
 * This baseline preserves the v10 defaults (sendDefaultPii off) for AionUi so
 * error reports keep the existing privacy posture (anonymous installation id;
 * feedback contact email only on scoped feedback events).
 *
 * Source: https://github.com/getsentry/sentry-javascript/blob/develop/MIGRATION.md#senddefaultpii-is-replaced-by-datacollection
 */
export const SENTRY_DATA_COLLECTION_V10_BASELINE = {
  userInfo: false,
  cookies: false,
  httpHeaders: {
    request: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
    response: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
  },
  httpBodies: [] as [],
  urlQueryParams: { deny: ['forwarded', '-ip', 'remote-', 'via', '-user'] },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
};
