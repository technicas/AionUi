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
  /** Subagent dispatch batch size (REQ-035 G1); single/bare dispatches omit it. */
  subagent_count?: number;
}

/** One workflow phase entry (REQ-035 Part 2 stage B). */
export interface ToolStepPhaseDto {
  index?: number;
  title?: string;
  done?: number;
  known?: number;
}

/** The last tool an agent used, for workflow roster lines. */
export interface ToolStepLastToolDto {
  name: string;
  summary?: string;
}

/** One workflow roster agent (structured progress). */
export interface ToolStepAgentDto {
  label?: string;
  model?: string;
  done?: boolean;
  tokens?: number;
  tool_calls?: number;
  last_tool?: ToolStepLastToolDto;
  duration_ms?: number;
  phase_index?: number;
  phase_title?: string;
}

/**
 * Structured progress for workflow cards / background tasks (REQ-035 Part 2
 * stage B). Additive; old messages have no progress and render legacy text.
 */
export interface ToolStepProgressDto {
  kind: string;
  task_kind?: string;
  task_id?: string;
  description?: string;
  elapsed_ms?: number;
  /** Terminal detail for a background card (e.g. "exit 0", "exit code 2", "failed", "killed"); absent while running. */
  note?: string;
  phase?: ToolStepPhaseDto | null;
  agent_label?: string;
  agents_count?: number;
  tokens?: number;
  phases?: ToolStepPhaseDto[];
  agents?: ToolStepAgentDto[];
}

/** Structured progress for one `tool_group` workflow agent entry. */
export interface ToolStepGroupEntryProgressDto {
  label?: string;
  model?: string;
  done?: boolean;
  tokens?: number;
  tool_calls?: number;
  last_tool?: ToolStepLastToolDto;
  duration_ms?: number;
  phase_index?: number;
  phase_title?: string;
}

export interface FormattedToolProgress {
  description?: string;
  output?: string;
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

  // Subagent dispatch (REQ-035 G1): `detail` carries the single-agent role/type
  // label, `subagent_count` (>=2) carries a batch size. The legacy English name
  // stays "subagent" / "subagent: {label}" / "{n} subagents".
  if (label.kind === 'subagent') {
    const subagentCount = label.subagent_count;
    if (typeof subagentCount === 'number' && Number.isFinite(subagentCount) && subagentCount >= 2) {
      const name = t('conversation.toolSteps.label.subagentCount', {
        n: subagentCount,
        defaultValue: `${subagentCount} subagents`,
      });
      return { name: appendActionCount(name, label, t) };
    }
    const name = detail
      ? t('conversation.toolSteps.label.subagentWithLabel', {
          label: detail,
          defaultValue: `subagent: ${detail}`,
        })
      : t('conversation.toolSteps.label.subagent', { defaultValue: 'subagent' });
    return { name: appendActionCount(name, label, t) };
  }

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

const formatClock = (ms: number | undefined): string | undefined => {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return undefined;
  const secs = Math.floor(ms / 1000);
  const minutes = Math.floor(secs / 60);
  return `${String(minutes).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
};

const formatTokenValue = (tokens: number | undefined): string => {
  if (typeof tokens !== 'number' || !Number.isFinite(tokens)) return '—';
  return tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens);
};

const shortModel = (model: string | undefined): string => {
  if (typeof model !== 'string' || model.trim().length === 0) return '?';
  const tail = model.split('.').pop() ?? model;
  return tail.replace(/^claude-/, '');
};

const formatSeconds = (ms: number | undefined): string | undefined => {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return undefined;
  return (ms / 1000).toFixed(1);
};

const formatAgentTail = (agent: ToolStepAgentDto, t: TFunction): string | undefined => {
  const bits: string[] = [];
  const lastTool = agent.last_tool;
  if (lastTool && typeof lastTool.name === 'string' && lastTool.name.length > 0) {
    const summary = typeof lastTool.summary === 'string' && lastTool.summary.length > 0 ? lastTool.summary : undefined;
    if (summary) {
      bits.push(
        t('conversation.toolSteps.workflow.lastTool', {
          name: lastTool.name,
          summary,
          defaultValue: `${lastTool.name}: ${summary}`,
        })
      );
    } else {
      bits.push(lastTool.name);
    }
  } else if (typeof agent.tool_calls === 'number' && agent.tool_calls > 0) {
    bits.push(
      t('conversation.toolSteps.workflow.toolsCount', {
        n: agent.tool_calls,
        defaultValue: `${agent.tool_calls} tools`,
      })
    );
  }
  const secs = formatSeconds(agent.duration_ms);
  if (secs !== undefined) {
    bits.push(t('conversation.toolSteps.workflow.seconds', { value: secs, defaultValue: `${secs}s` }));
  }
  return bits.length > 0 ? bits.join('   ') : undefined;
};

/**
 * Format structured workflow-card progress (`ToolCallEventData.progress`).
 * Returns `undefined` for missing/unknown progress so callers render the
 * legacy `description`/`output` byte-for-byte. Pure; pass the live `t`.
 */
export function formatToolProgress(
  progress: ToolStepProgressDto | undefined,
  t: TFunction
): FormattedToolProgress | undefined {
  if (!progress || typeof progress.kind !== 'string') return undefined;

  if (progress.kind === 'background_task') {
    const taskId =
      typeof progress.task_id === 'string' && progress.task_id.trim().length > 0 ? progress.task_id : undefined;
    if (!taskId) return undefined;
    if (progress.task_kind !== 'bg_task' && progress.task_kind !== 'subagent') return undefined;
    const taskWords =
      progress.task_kind === 'subagent'
        ? t('conversation.toolSteps.workflow.subagent', {
            taskId,
            defaultValue: `subagent ${taskId}`,
          })
        : t('conversation.toolSteps.workflow.bgTask', {
            taskId,
            defaultValue: `bg task ${taskId}`,
          });
    const desc =
      typeof progress.description === 'string' && progress.description.trim().length > 0
        ? progress.description
        : undefined;
    const base = desc
      ? t('conversation.toolSteps.workflow.headlineWithDesc', {
          desc,
          headline: taskWords,
          defaultValue: `${desc} · ${taskWords}`,
        })
      : t('conversation.toolSteps.workflow.headline', { headline: taskWords, defaultValue: taskWords });
    const clock = formatClock(progress.elapsed_ms);
    if (!clock) return undefined;
    const baseWithClock = t('conversation.toolSteps.workflow.headlineWithClock', {
      headline: base,
      clock,
      defaultValue: `${base} · ${clock}`,
    });
    // Terminal detail (BUG-210): appended after the clock as a raw backend token
    // (e.g. "exit 0"); absent/blank on running frames keeps the legacy output.
    const note = typeof progress.note === 'string' ? progress.note.trim() : '';
    const description = note ? `${baseWithClock} · ${note}` : baseWithClock;
    return { description };
  }

  if (progress.kind !== 'workflow') return undefined;

  const clock = formatClock(progress.elapsed_ms);
  if (!clock) return undefined;

  const parts: string[] = [];
  const phases = Array.isArray(progress.phases) ? progress.phases : [];
  if (progress.phase) {
    const title =
      typeof progress.phase.title === 'string' && progress.phase.title.length > 0
        ? progress.phase.title
        : phases.find((p) => p.index === progress.phase?.index)?.title;
    if (typeof title === 'string' && title.length > 0) {
      parts.push(
        t('conversation.toolSteps.workflow.phaseWithProgress', {
          title,
          done: progress.phase.done ?? 0,
          known: progress.phase.known ?? 0,
          defaultValue: `${title} [${progress.phase.done ?? 0}/${progress.phase.known ?? 0}]`,
        })
      );
    }
  }
  if (typeof progress.agent_label === 'string' && progress.agent_label.length > 0) {
    parts.push(progress.agent_label);
  }
  const agents = Array.isArray(progress.agents) ? progress.agents : [];
  const agentsCount = typeof progress.agents_count === 'number' ? progress.agents_count : agents.length;
  parts.push(
    t('conversation.toolSteps.workflow.agentsCount', {
      n: agentsCount,
      defaultValue: `${agentsCount} agents`,
    })
  );
  const tokenValue = formatTokenValue(progress.tokens);
  parts.push(t('conversation.toolSteps.workflow.tokens', { value: tokenValue, defaultValue: `${tokenValue} tok` }));
  parts.push(clock);
  const description = parts.join(' · ');

  const renderAgentLine = (agent: ToolStepAgentDto): string => {
    const mark = agent.done ? '✔' : '⋯';
    const label = typeof agent.label === 'string' && agent.label.trim().length > 0 ? agent.label : '?';
    const model = shortModel(agent.model);
    const tokens = formatTokenValue(agent.tokens);
    let line = t('conversation.toolSteps.workflow.agentLine', {
      mark,
      label,
      model,
      tokens,
      defaultValue: `  ${mark} ${label} ${model} ${tokens} tok`,
    });
    const tail = formatAgentTail(agent, t);
    if (tail) line += `   ${tail}`;
    return line;
  };

  // Legacy `render_output` groups the roster with a BTreeMap<Option<u32>, _>:
  // unphased agents (`None`) come first, then phases in ascending index order
  // (including indices that are out of order or absent from `phases`). Phases
  // without agents produce no header line.
  const lines: string[] = [];
  const validAgents = agents.filter((agent): agent is ToolStepAgentDto => Boolean(agent));
  const phaseByIndex = new Map<number, ToolStepPhaseDto>();
  for (const phase of phases) {
    if (phase && typeof phase.index === 'number' && !phaseByIndex.has(phase.index)) {
      phaseByIndex.set(phase.index, phase);
    }
  }
  const unphased: ToolStepAgentDto[] = [];
  const agentsByPhase = new Map<number, ToolStepAgentDto[]>();
  for (const agent of validAgents) {
    const idx = agent.phase_index;
    if (typeof idx === 'number') {
      const bucket = agentsByPhase.get(idx);
      if (bucket) bucket.push(agent);
      else agentsByPhase.set(idx, [agent]);
    } else {
      unphased.push(agent);
    }
  }
  for (const agent of unphased) lines.push(renderAgentLine(agent));
  for (const idx of [...agentsByPhase.keys()].toSorted((a, b) => a - b)) {
    const grouped = agentsByPhase.get(idx) ?? [];
    const meta = phaseByIndex.get(idx);
    const title =
      typeof meta?.title === 'string' && meta.title.length > 0
        ? meta.title
        : (grouped.find((agent) => typeof agent.phase_title === 'string' && agent.phase_title.length > 0)
            ?.phase_title ?? '');
    if (title.length > 0) {
      const done = typeof meta?.done === 'number' ? meta.done : grouped.filter((agent) => agent.done).length;
      const known = typeof meta?.known === 'number' ? meta.known : grouped.length;
      lines.push(
        t('conversation.toolSteps.workflow.phaseLine', {
          index: idx,
          title,
          done,
          known,
          defaultValue: `Phase ${idx}  ${title}   [${done}/${known}]`,
        })
      );
    }
    for (const agent of grouped) lines.push(renderAgentLine(agent));
  }
  return { description, output: lines.join('\n') };
}

/**
 * Format structured progress for one `tool_group` workflow agent entry.
 * Returns `undefined` when absent so callers keep the legacy description.
 */
export function formatToolGroupEntryProgress(
  progress: ToolStepGroupEntryProgressDto | undefined,
  t: TFunction
): { description: string } | undefined {
  if (!progress || typeof progress !== 'object') return undefined;
  const bits: string[] = [];
  if (typeof progress.phase_index === 'number') {
    const title = typeof progress.phase_title === 'string' ? progress.phase_title : '';
    bits.push(
      title.length > 0
        ? t('conversation.toolSteps.workflow.phaseTag', {
            index: progress.phase_index,
            title,
            defaultValue: `[P${progress.phase_index} ${title}]`,
          })
        : `[P${progress.phase_index}]`
    );
  }
  bits.push(shortModel(progress.model));
  const tokenValue = formatTokenValue(progress.tokens);
  bits.push(t('conversation.toolSteps.workflow.tokens', { value: tokenValue, defaultValue: `${tokenValue} tok` }));
  if (typeof progress.tool_calls === 'number' && progress.tool_calls > 0) {
    bits.push(
      t('conversation.toolSteps.workflow.toolsCount', {
        n: progress.tool_calls,
        defaultValue: `${progress.tool_calls} tools`,
      })
    );
  }
  const lastTool = progress.last_tool;
  if (lastTool && typeof lastTool.name === 'string' && lastTool.name.length > 0) {
    const summary = typeof lastTool.summary === 'string' && lastTool.summary.length > 0 ? lastTool.summary : undefined;
    bits.push(
      summary
        ? t('conversation.toolSteps.workflow.lastTool', {
            name: lastTool.name,
            summary,
            defaultValue: `${lastTool.name}: ${summary}`,
          })
        : lastTool.name
    );
  }
  const secs = formatSeconds(progress.duration_ms);
  if (secs !== undefined) {
    bits.push(t('conversation.toolSteps.workflow.seconds', { value: secs, defaultValue: `${secs}s` }));
  }
  return { description: bits.join(' · ') };
}
