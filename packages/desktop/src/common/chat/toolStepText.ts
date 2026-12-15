/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TFunction } from 'i18next';

/**
 * Structured tool-step label emitted by AionCore (REQ-035 Part 2, additive).
 * Legacy `name` stays on the message for old frontends/messages; this DTO is
 * optional and absent on old persisted messages.
 */
export interface ToolStepLabelDto {
  kind: string;
  detail?: string | null;
  detail_source?: string;
  task_id?: string;
  status?: string;
  action_count?: number;
}

/**
 * Reserved for REQ-035 Part 2 stage B (workflow cards / roster / tool_group
 * progress). Stage A only preserves the field without rendering it.
 */
export interface ToolStepProgressDto {
  kind: string;
  [key: string]: unknown;
}

export interface FormattedToolStepLabel {
  name: string;
  description?: string;
}

interface SimpleKindSpec {
  templateKey: string;
  emptyKey: string;
  enTemplate: (detail: string) => string;
  enEmpty: string;
}

const SIMPLE_KINDS: Record<string, SimpleKindSpec> = {
  run: {
    templateKey: 'conversation.toolSteps.label.run',
    emptyKey: 'conversation.toolSteps.label.runEmpty',
    enTemplate: (detail) => `Run ${detail}`,
    enEmpty: 'Run command',
  },
  read: {
    templateKey: 'conversation.toolSteps.label.read',
    emptyKey: 'conversation.toolSteps.label.readEmpty',
    enTemplate: (detail) => `Read ${detail}`,
    enEmpty: 'Read command',
  },
  edit: {
    templateKey: 'conversation.toolSteps.label.edit',
    emptyKey: 'conversation.toolSteps.label.editEmpty',
    enTemplate: (detail) => `Edit ${detail}`,
    enEmpty: 'Edit command',
  },
  write: {
    templateKey: 'conversation.toolSteps.label.write',
    emptyKey: 'conversation.toolSteps.label.writeEmpty',
    enTemplate: (detail) => `Write ${detail}`,
    enEmpty: 'Write command',
  },
  search: {
    templateKey: 'conversation.toolSteps.label.search',
    emptyKey: 'conversation.toolSteps.label.searchEmpty',
    enTemplate: (detail) => `Search ${detail}`,
    enEmpty: 'Search command',
  },
  glob: {
    templateKey: 'conversation.toolSteps.label.glob',
    emptyKey: 'conversation.toolSteps.label.globEmpty',
    enTemplate: (detail) => `Glob ${detail}`,
    enEmpty: 'Glob command',
  },
  fetch: {
    templateKey: 'conversation.toolSteps.label.fetch',
    emptyKey: 'conversation.toolSteps.label.fetchEmpty',
    enTemplate: (detail) => `Fetch ${detail}`,
    enEmpty: 'Fetch command',
  },
  skill: {
    templateKey: 'conversation.toolSteps.label.skill',
    emptyKey: 'conversation.toolSteps.label.skillEmpty',
    enTemplate: (detail) => `Skill ${detail}`,
    enEmpty: 'Skill command',
  },
  list_files: {
    templateKey: 'conversation.toolSteps.label.listFiles',
    emptyKey: 'conversation.toolSteps.label.listFilesEmpty',
    enTemplate: (detail) => `List files ${detail}`,
    enEmpty: 'List files command',
  },
};

const nonEmptyDetail = (label: ToolStepLabelDto): string | undefined => {
  if (typeof label.detail !== 'string') return undefined;
  return label.detail.trim().length > 0 ? label.detail : undefined;
};

const localizeTaskStatus = (rawStatus: string, t: TFunction): string => {
  switch (rawStatus.trim().toLowerCase()) {
    case 'completed':
      return t('conversation.toolSteps.label.status.completed', { defaultValue: 'completed' });
    case 'in_progress':
      return t('conversation.toolSteps.label.status.in_progress', { defaultValue: 'in_progress' });
    case 'pending':
      return t('conversation.toolSteps.label.status.pending', { defaultValue: 'pending' });
    default:
      return rawStatus;
  }
};

const appendActionCount = (name: string, label: ToolStepLabelDto, t: TFunction): string => {
  const count = label.action_count;
  if (typeof count !== 'number' || count <= 1) return name;
  const suffix = t('conversation.toolSteps.label.actionCount', {
    n: count,
    defaultValue: `${count} actions`,
  });
  return `${name} · ${suffix}`;
};

/**
 * Format a structured tool-step label with the current locale.
 *
 * Pure function: the caller passes the live i18next `t`, and the result is not
 * cached, so switching the UI language re-renders translated labels. Returns
 * `undefined` for `raw`/unknown/missing labels so callers fall back to the
 * legacy `name` byte-for-byte (old persisted messages have no label).
 */
export function formatToolLabel(label: ToolStepLabelDto | undefined, t: TFunction): FormattedToolStepLabel | undefined {
  if (!label || typeof label.kind !== 'string') return undefined;
  const detail = nonEmptyDetail(label);

  if (label.kind === 'raw') return undefined;

  if (label.kind === 'task_update') {
    const taskId = typeof label.task_id === 'string' && label.task_id.trim().length > 0 ? label.task_id : undefined;
    if (!taskId) return undefined;
    if (typeof label.status === 'string' && label.status.trim().length > 0) {
      const status = localizeTaskStatus(label.status, t);
      return {
        name: appendActionCount(
          t('conversation.toolSteps.label.taskUpdate', {
            id: taskId,
            status,
            defaultValue: `Task ${taskId} → ${status}`,
          }),
          label,
          t
        ),
      };
    }
    return {
      name: appendActionCount(
        t('conversation.toolSteps.label.taskId', {
          id: taskId,
          defaultValue: `Task ${taskId}`,
        }),
        label,
        t
      ),
    };
  }

  // Backend TaskStop carries the task id in `task_id` (detail is always None).
  if (label.kind === 'stop_task') {
    const taskId = typeof label.task_id === 'string' && label.task_id.trim().length > 0 ? label.task_id : undefined;
    if (!taskId) return undefined;
    const name = t('conversation.toolSteps.label.stopTask', {
      id: taskId,
      defaultValue: `Stop task ${taskId}`,
    });
    return { name: appendActionCount(name, label, t) };
  }

  // Agent/Task description and TaskCreate subject are model-authored text: show
  // them verbatim; without text fall back to the legacy name (e.g. "Task").
  if (label.kind === 'agent' || label.kind === 'task_create') {
    if (!detail) return undefined;
    return { name: appendActionCount(detail, label, t) };
  }

  if (label.kind === 'message') {
    if (!detail) return undefined;
    const name = t('conversation.toolSteps.label.messageTo', {
      to: detail,
      defaultValue: `Message ${detail}`,
    });
    return { name: appendActionCount(name, label, t) };
  }

  // Bash/Monitor descriptions are model-authored; legacy renders them bare.
  // Monitor follows the Run templates (the backend legacy uses "Run ...").
  if (detail && label.detail_source === 'description' && (label.kind === 'run' || label.kind === 'monitor')) {
    return { name: appendActionCount(detail, label, t) };
  }

  const kind = label.kind === 'monitor' ? 'run' : label.kind;
  const spec = SIMPLE_KINDS[kind];
  if (!spec) return undefined;

  const name = detail
    ? t(spec.templateKey, { detail, defaultValue: spec.enTemplate(detail) })
    : t(spec.emptyKey, { defaultValue: spec.enEmpty });
  return { name: appendActionCount(name, label, t) };
}
