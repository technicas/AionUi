# 工具步骤标签结构化与多语言（REQ-035 Part 2，方案 A）

关联：REQ-035（见 [ISSUES.md](../ISSUES.md#req-035)），Part 1 见 `ISSUES.md` REQ-035 实施与验证。设计依据：P5-745 只读设计（`%TEMP%\req035-part2-design\report.md`，2026-12-15）与 Lead 采纳决定（P5-746 文档先行）。**状态：阶段 A 已实施（fork.41 起包含）——AionCore `d7b224c7` + AionUi `4f5ed027a` / 修复 `90a856830`；阶段 B 已实施（fork.41 起包含）——AionCore `7a88b691`（15 文件 +1172/−17）+ AionUi `18d551565`（23 文件 +940/−26）+ `42527e10c`（4 文件 +303/−16），P5-757 复核通过；阶段 C 已实施（未真机/未出包，2026-12-21）——AionUi `03a684c6a`（21 文件 +381/−27，见 §11）**。版本口径：**fork.41 起包含：AionCore `d7b224c7`+`7a88b691`、AionUi `90a856830`+`42527e10c`**，待 MT-125 真机。Part 1 已实施 AionUi `40a06964e`，待 MT-124。事实基线：AionCore `7a88b691`、AionUi `42527e10c`（2026-12-15）；下文 §2/§3 行号基于设计基线 `c33fc8e9`/`403bd30b6`，实施后行号见 §9/§10/§11。

## 1. 解决什么问题、用户如何感知

- Part 1 只本地化了前端固定 UI 文案（View Steps/Input/Output 等）。工具步骤行里的 `Run`/`Read`/`Edit`/`Write`/`Search`/`Glob`/`Fetch`/`Skill`、`bg task`/`subagent`、`Phase`/`agents`/`tok`/`tools` 等由 AionCore 生成，仍是固定英文；非英文界面下步骤区仍中英混杂。
- 方案 A：后端**追加**语言无关的结构化字段（kind + 参数），同时保留现有 legacy 英文渲染字段；前端优先按结构化字段用当前语言渲染，老消息/未知字段逐字节走现有 legacy 英文路径，不做回溯重译。用户感知：新会话/新消息的工具步骤标签与工作流卡随界面语言切换；老会话保持原有英文原样。

## 2. 数据链事实（基线 `c33fc8e9` / `403bd30b6`）

### 2.1 后端产出（AionCore）

- **claude Direct CLI**：`crates/aionui-session/src/adapter/claude.rs:536` `name: tool_call_display_name(raw_name, &input)`；实现 `:1491-1557`（`MAX_DETAIL_CHARS=96` 截断 + `…`、空白折叠）：Bash/Monitor 优先 `args.description`（模型 authored），否则 `Run {command}`/`Run command`；Agent/Task 用 `description` 否则原名；Read/Edit/NotebookEdit/Write → `Read|Edit|Write {file_name}`/`{verb} command`；Grep/WebSearch/ToolSearch → `Search {pattern|query}`；Glob → `Glob {pattern}`；WebFetch → `Fetch {url}`；Skill → `Skill {skill}`；TaskCreate → subject 否则原名；TaskUpdate → `Task {id} → {status}`/`Task {id}`；TaskStop → `Stop task {task_id}`；SendMessage → `Message {to}`；未知/mcp\_\_\* → 原名。测试 `:2389-2540` 钉住 legacy 英文字符串。
- **codex**：`crates/aionui-session/src/backend/codex_conn.rs:3202-3246` `command_execution_display_name(item)`（`commandActions` 首项 read/search/listFiles/unknown → `Read/Search/List files/Run {detail}`，无 detail → `{verb} command`，`action_count>1` 追加 ` · N actions`）；调用 `:3391`。测试 `:6115-6150` 附近钉住 legacy 串。
- **antigravity**：`crates/aionui-session/src/backend/antigravity/translate.rs:211-226` `display_tool_name`（`call_mcp_tool` → `server/tool`，其余原名）；`:369-381` `subagent_display_name`（`subagent` / `subagent: {label}` / `{n} subagents`）——属于阶段 C 范围（本期不做）。
- **aionrs**：`crates/aionui-ai-agent/src/capability/backend_output_sink.rs:71-85` 直接发工具原生 `name`，无英文拼接标签。
- **ACP lane**：`crates/aionui-ai-agent/src/protocol/events/tool_call.rs:50-105` `AcpToolCallEventData.update.title` 由第三方 ACP agent 提供并透传，不是本仓固定词；前端 `File Edit/File Read/Shell Command/Pending/In Progress`、`buildParamSummary` 的 `in` 属阶段 C。
- **工作流进度**：`crates/aionui-ai-agent/src/workflow_progress.rs`：bg/subagent headline（`render`/`render_description :375-419`，`new_task`/`new_subagent :229-245` 的 `"bg task"`/`"subagent"`）；卡标题 `:392-419`（`{phase/title} [{done}/{known}] · {agent_label} · {n} agents · {tok} tok · {mm:ss}`，`fmt_tokens :557-563`、`fmt_clock :565-568`）；展开正文 `:420-478`（`Phase {idx}  {title}   [{done}/{known}]`、agent 行、`{n} tools`、`{:.1}s`、`—`/`?`）；`ToolGroupEntry.description` `:479-525`。测试 `:679-930` 钉住 legacy 英文串。
- **事件桥接**：`crates/aionui-ai-agent/src/session_agent.rs:5815-5831` 首帧 `ToolCallEventData{call_id,name,args,input,status:Running,description:None}`；`:5853-5870` 终态帧 `name:""`；`stamp_tool_name :5704`（调用 `:4624`）用首帧 name 补后续空 name 帧。`tool_call.rs:7-38` 现有 `#[serde(default, skip_serializing_if=...)]` 注释明确依赖下游 merge-patch（空 name/null 会删除已存字段）。
- **WS/落库**：`stream_relay.rs:719-721` ToolCall → `forward_to_websocket` + `persist_tool_call`；工作流卡发 `tool_call`(card) 与 `tool_group`(agents)，经 `normalize_keys_to_snake_case`（`aionui-common/src/case_convert.rs:42-64`）——新字段请统一 snake_case。

### 2.2 持久化与历史读取

- 落库：`crates/aionui-conversation/src/stream_persistence.rs:473-524 persist_tool_call`（`content = serde_json::to_string(ToolCallEventData)`）；`:642-690 persist_tool_group`（整数组 JSON 全量替换）。**不改 DB schema，无迁移**：`messages.content` 已是 JSON 文本。
- 合并语义：`crates/aionui-db/src/repository/sqlite_conversation.rs:119-160 upsert_message_once` 用 `json_patch(messages.content, excluded.content)`（RFC 7396）；`update_message :1052-1103` 整串替换（tool_group）。**新字段必须 `Option` + `skip_serializing_if = "Option::is_none"`**：显式 `null` 会被 merge-patch 删除已存字段。
- 启动修复：`crates/aionui-conversation/src/startup_recovery.rs:90-130` 对遗留 `work` 的 tool_call/tool_group 仅改 status，保留其余 JSON 字段。
- 历史读取：`aionui-conversation/src/service.rs:3284-3360 list_messages` → `convert.rs:153-175 row_to_message_response` 原样解析 content；compact 模式 `convert.rs:178-227`（`TOOL_CONTENT_COMPACT_THRESHOLD_BYTES=64*1024` `:13`，`TOOL_CONTENT_PREVIEW_CHARS=4096` `:14`）截断长字符串并加 `_compact`；`extract_preview_text :255+` 收集文本（legacy 字段保留故行为不变）。
- 前端消费（AionUi `403bd30b6`）：WS `chatLib.ts` `tool_call` 浅合并（按 `call_id`）；历史 `TMessage` content 已是对象；类型 `chatLib.ts:216-234`（`IMessageToolCall`）、`:242-290`（`IMessageToolGroup`）。渲染：`MessageList.tsx:417-445` 归入 `tool_summary`，`:711` 渲染 `MessageToolGroupSummary`；`:288-300` 单条 `MessageToolCall`/`MessageAcpToolCall`。`normalizeToolCall.ts:57-84`（tool_group，description 截 100 字符）、`:102-131`（ACP `buildParamSummary`，含英文 `in`）、`:185-212`（tool_call，现有 `name`/`description`/input 回退 args）；显示点 `MessageToolGroupSummary.tsx:104-112`、`MessageToolCall.tsx:121-125`。Part 1 已加入 `conversation.toolSteps.{viewSteps,viewStepsCount,loading,loadFailed,input,output}`（13 locale）。
- 老消息判据：历史行只有 `{call_id,name,args,status,input,output,description,parent_call_id?,image?}`，无结构化字段/版本号；`!label && !progress` 即老消息，逐字节走 legacy 英文路径，不做启发式重译。

## 3. 结构化字段设计（方案 A，additive）

### 3.1 直接工具步骤标签（阶段 A）

在 `crates/aionui-ai-agent/src/protocol/events/tool_call.rs` `ToolCallEventData` 增可选 `label`（`#[serde(default, skip_serializing_if = "Option::is_none")]`）：

```jsonc
"label": { "kind": "read", "detail": "service.rs" }
"label": { "kind": "run", "detail": "cargo test", "detail_source": "description" } // description=模型 authored，原样不译；command=参数原文
"label": { "kind": "run", "detail": null } // 无命令 → 前端渲染本地化 "Run command"
"label": { "kind": "task_update", "task_id": "3", "status": "completed" }
"label": { "kind": "run", "detail": "echo hi", "action_count": 2 } // codex 多动作
"label": { "kind": "raw" } // 未知/mcp__*：前端回退 legacy name（原名），不显示 label
```

- `kind` 枚举（serde snake_case）：`run, read, edit, write, search, glob, fetch, skill, list_files, agent, task_create, task_update, stop_task, message, monitor, raw`（与 `tool_call_display_name` 每个分支一一对应；`WebSearch/ToolSearch` 与 `Grep` 同用 `search`，由 `detail` 携带 pattern/query；Rust 负责 96 字符/单行截断与省略号，与现状一致）。
- 字段：`kind`（必填）、`detail`（可选，模型/参数文本）、`detail_source`（可选 `description|command|...`）、`task_id`、`status`、`action_count`（可选）。
- **单一 helper 双出** `(label, legacy_name)`：legacy 英文 `name` 由同一 label 渲染（保留逗号/空格/`→`/`command`/`actions` 逐字节一致），避免双写漂移；现有 claude/codex legacy 测试继续钉死字节，新增 label 断言。
- `name` 字段继续按现状填充并走 `stamp_tool_name`；`label` 只在首帧带出，后续终态/增量帧缺省（json_patch 保留；live 前端浅合并只覆盖显式键）。Rust 测试钉住 `terminal_frame_does_not_include_label_or_null`。现有 `description` 语义不变。

### 3.2 工作流进度卡与 tool_group（阶段 B，最终落地 schema）

legacy `description`/`output` 保留不动；同一帧增可选结构化 `progress: Option<ToolProgress>`（`#[serde(default, skip_serializing_if = "Option::is_none")]`）：

```jsonc
"progress": {
  "kind": "background_task",
  "task_kind": "bg_task" | "subagent",
  "task_id": "bdyspm202",
  "description": "Sleep 15 seconds", // 模型/参数文本，仅在非空且 != tool_name 时带出；原样不 elide
  "elapsed_ms": 9000
}
"progress": {
  "kind": "workflow",
  "phase": { "title": "Run", "index": 1, "done": 1, "known": 2 }, // focus agent 解析；缺省省略
  "agent_label": "run:A", // 缺省省略
  "agents_count": 2,
  "tokens": 2000, // 所有有值 agent tokens 之和；全缺省则键省略（前端渲染 "— tok"，legacy 仍 "0 tok"）
  "elapsed_ms": 9000,
  "phases": [ { "index": 1, "title": "Run", "done": 1, "known": 2 } ], // 声明 phases ∪ agent 引用且标题可解析，按 index 升序去重
  "agents": [ { "label": "run:A", "model": "claude-opus-4-8", "done": true, "tokens": 2000,
                "tool_calls": 3, "last_tool": { "name": "Read", "summary": "/a/b/x.ts" },
                "duration_ms": 1234, "phase_index": 1, "phase_title": "Run" } ]
}
```

- `ToolGroupEntry` 增可选 `progress: Option<ToolGroupEntryProgress>`（与 `WorkflowAgentProgress` 同 9 个扁平字段：`label/model/done/tokens/tool_calls/last_tool/duration_ms/phase_index/phase_title`），legacy `description` 保留；`persist_tool_group` 整数组全量替换，字段随数组落库。
- 序列化：`ToolProgress` 内部标签 `kind` snake_case；所有可选字段 `Option` + `skip_serializing_if = "Option::is_none"`（无 null 输出）；`WorkflowPhaseProgress.title` 后端必填，前端 DTO 可选仅防御。
- 后端单一数据源：`workflow_progress.rs` `render_progress` 与 legacy `render_description/render_output/render_entries` 共用 focus agent/phase progress/last tool/agent progress 的同一 ledger 数据；`background_task.description` 空/纯空白/等于 `tool_name` 时省略，legacy headline 仍 `elide_middle(...,48)`；workflow `model` 保留原始值，前端 `shortModel` 取尾段去 `claude-` 前缀（缺省 `?`）。
- 前端渲染：`formatToolProgress`/`formatToolGroupEntryProgress`（`toolStepText.ts`）按当前 `t` 实时格式化，缺/未知 progress 返回 undefined，组件 `formatted ?? legacy`；roster 按 `phases` 顺序分组（phase 行 + 匹配 `phase_index` 的 agent，保留原序），未匹配 agent 追加在最后 phase 之后；`tokens` 缺省 `—`（`formatTokenValue`，`>=1000` 显示 `x.xk`）；`last_tool` 有 summary 用 `lastTool` 模板否则原名，无 last_tool 时 `tool_calls>0` 显示 toolsCount，再 duration `x.xs`；`formatClock` 缺省 `00:00`。
- `progress` 仅在卡帧/tool_group 带出（`take_emission`、`render_entries`）；终态/普通 `tool_call` 帧 `progress: None` 不出键（不删已存字段）。
- 每次 500ms 节流刷新重复携带结构化 roster：字段限短字符串（summary 仍按 `elide_middle(...,48)`），体积与现有 description/output 同量级（推断，需实测 payload）。

### 3.3 兼容与存储约束

- **additive + 保留 legacy 英文渲染字段**：新后端+旧前端 → 忽略新字段显示 legacy；旧后端+新前端 → 缺字段 fallback legacy；旧 DB 行 → fallback legacy；老前端渲染新消息显示 legacy 英文（与今天一致）。
- **不改 DB schema、无迁移、无 REST 变更**；新字段在现有 `ToolCallEventData`/`ToolGroupEntry` JSON 内。
- 所有新字段必须 `Option` + `skip_serializing_if = "Option::is_none"`（防 json_patch 删除）；字段统一 snake_case（适配 `normalize_keys_to_snake_case`）。
- 前向兼容：前端遇到未知 `kind` 回退 legacy `name`；TS 端对终态帧若出现 `label:null` 当作同值校验而非删除（Rust 侧测试保证不输出）。
- 无需 schema version；判据为 `label`/`progress` 存在且 `kind` 已知。

## 4. 前端渲染设计（AionUi）

- 新增纯格式化模块（建议 `packages/desktop/src/common/chat/toolStepText.ts`）：`formatToolLabel(label, t): {name: string; description?: string} | undefined`（或 `formatToolStep`），输入结构化 label + i18n `t`，未知 kind 返回 `undefined` 让调用方用 legacy `name`；另提供 workflow/tool_group formatter（title/roster 行/tokens/clock）。**纯函数不缓存已翻译字符串**，组件内用 `useTranslation()` 的 `t` 实时格式化（语言切换即刷新）。
- `NormalizedToolCall`（`normalizeToolCall.ts:6-17`）增可选 `label?`、`progress?`、`groupEntryProgress?`，保留现有 `name/description/input/output/...`；`normalizeToolCall`/`normalizeToolGroup` 保留 legacy `name`/`description` 原样，组件渲染时优先 formatter。
- 渲染点：`MessageToolGroupSummary.tsx:104-112`、`MessageToolCall.tsx:121-125` 统一走结构化格式化；`MessageAcpToolCall.tsx` 留阶段 C。
- i18n：13 locale（`i18n-config.json`）新增 `conversation.toolSteps.label.*` **整句模板**（避免语序问题）与 `workflow.*` 键；插值参数避免叫 `count`（i18next 会尝试 `_one/_other` 复数键；Part 1 `viewStepsCount` 已用 `count` 且未在真实 i18next 验证，新键用 `{{n}}` 或补齐复数形式）：
  - `label.run` = `Run {{detail}}` / `label.runEmpty` = `Run command`；`label.read`/`readEmpty`、`edit`/`editEmpty`、`write`/`writeEmpty`、`search`/`searchEmpty`、`glob`/`globEmpty`、`fetch`/`fetchEmpty`、`skill`/`skillEmpty`、`listFiles`/`listFilesEmpty`、`stopTask`/`stopTaskEmpty`、`message`/`messageEmpty`、`monitor` 等；
  - `label.taskUpdate` = `Task {{id}} → {{status}}`、`label.taskId` = `Task {{id}}`、`label.messageTo` = `Message {{to}}`；
  - `workflow.bgTask` = `bg task {{taskId}}`、`workflow.subagent` = `subagent {{taskId}}`、`workflow.headlineWithDesc` = `{{desc}} · {{taskWords}} {{taskId}}`、`workflow.headline` = `{{taskWords}} {{taskId}}`、`workflow.phaseWithProgress` = `{{title}} [{{done}}/{{known}}]`、`workflow.agentsCount` = `{{n}} agents`、`workflow.tokens` = `{{value}} tok`、`workflow.toolsCount` = `{{n}} tools`、`workflow.seconds` = `{{value}}s`、`workflow.phaseLine`、`workflow.agentLine` 等。
- **状态词**：`task_update.status` 等映射已知值（`completed`/`in_progress`/`pending` 等）到 locale 文案，未知值回退原文。
- **模型文本不翻译**：`description`/`subject`/phase title/agent label/文件名/命令/pattern/url 及 `last_tool.summary` 一律数据原样插入。
- **老消息 fallback**：`!label && !progress` → 现有 `normalizeToolCall` 输出的 `name/description` 与渲染逻辑完全不变（Part 1 键与 DOM 测试保持通过）；混合列表逐条判定；不做启发式解析/回溯重译。
- **阶段 A 最终口径（P5-750 拍板，已实施）**：
  - `stop_task` 读后端 `task_id` 字段（detail 恒 None），模板参数 `{{id}}`；缺 `task_id` 返回 undefined 走 legacy。
  - `detail_source === "description"` 且 detail 非空（run/monitor/agent）→ 直接显示裸 detail，不加固定动词前缀，各 locale 原样。
  - `agent` / `task_create`：detail 非空 → 裸 detail；空 → undefined 走 legacy（保留 `Task`/`TaskCreate` 原名）。
  - `message`：detail(to) 非空 → `messageTo {{to}}`；空 → undefined 走 legacy。
  - `monitor` 与 run 一致：description → 裸 detail；command → run 模板；空 → runEmpty（与后端 legacy `Run …`/`Run command` 对齐）。
  - 其余 run/read/edit/write/search/glob/fetch/skill/list_files/stop_task/task_update 的 en-US 带参/Empty 模板与后端 `legacy_name` 对齐；非英文 locale 保持本地化；`action_count > 1` 追加 ` · {{n}} actions`（locale 本地化）。
  - 13 locale 新增 35 个 `conversation.toolSteps.label.*` 键（含 `status.completed`/`in_progress`/`pending` 与 `actionCount`）；未用键（`agent*`/`taskCreate*`/`message*`/`monitor*`/`stopTaskEmpty`）保留非空，待人工校对。
- 13 locale 新文案由前端工程师补齐，**标注待人工校对**（不承诺机翻即终稿）。

## 5. 阶段范围与不做项

| 阶段  | 范围                                                                                                                                                                                                                                                                                                                                                                              | 本期                                                                                                            |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **A** | 直接工具步骤标签：AionCore `ToolCallEventData.label`（kind 枚举 + detail/detail_source/task_id/status/action_count；legacy name 由同一 helper 渲染逐字节不变）+ `claude.rs`/`codex_conn.rs` 产出；AionUi 纯 formatter + `normalizeToolCall` + `MessageToolGroupSummary`/`MessageToolCall` + 13 locale（`conversation.toolSteps.label.*` 整句模板，插值避免 `count` 复数键）+ 测试 | 已实施（AionCore `d7b224c7` + AionUi `4f5ed027a` / `90a856830`，fork.41 起包含；待 MT-125 真机）                |
| **B** | 工作流卡/roster/tool_group 结构化 `progress`（`background_task`/`workflow`；`ToolGroupEntry.progress`）；前端按 locale 渲染，legacy fallback                                                                                                                                                                                                                                      | 已实施（AionCore `7a88b691` + AionUi `18d551565`/`42527e10c`，fork.41 起包含；P5-757 复核通过；待 MT-125 真机） |
| **C** | ACP 前端硬编码词（`File Edit`/`File Read`/`Shell Command`/`Pending`/`In Progress`、`buildParamSummary` 的 `in`）与 antigravity subagent 文案（`subagent_display_name` 等）                                                                                                                                                                                                        | 后续排期，本期不做                                                                                              |

- 本期明确不做：DB schema 迁移；老消息回溯重译/启发式英文解析；模型自由文本翻译；aionrs 工具原生名翻译；`MessageAcpToolCall` 固定词（阶段 C）。
- 验收版本口径：fork.41 起包含（AionCore `d7b224c7`+`7a88b691`、AionUi `90a856830`+`42527e10c`），待 MT-125 真机。

## 6. 测试计划与验收

### 6.1 后端单测（阶段 A/B）

- `claude.rs`：每个分支 `ToolStepLabel` 断言（description 优先/command 回退/空 → detail None/长截断/文件名尾段/TaskUpdate/TaskStop/SendMessage/未知 → raw）；legacy 字符串测试保持逐字节通过（可改为经新 helper 渲染后断言）。
- `codex_conn.rs`：`command_execution_display_name` 对应 label（read/search/listFiles/run/unknown、action_count）与 legacy 串不变。
- `session_agent.rs`：首帧带 label、终态/增量帧不带 label 也不带 null；`stamp_tool_name` 不破坏 label。
- `workflow_progress.rs`：现有 legacy description/output/entries 断言全保持；新增 `progress` 字段断言（background/subagent/workflow roster、去重、elapsed/tokens）。
- `aionui-db`：merge-patch 测试（首帧带 label/progress → 终态缺省帧后仍保留；旧行读取正常）；`convert.rs` compact 短 detail 不截断；其它 `ToolCallEventData` 构造点补 `label: None, progress: None`。
- 阶段 C（后续）：antigravity subagent label/legacy 双断言。

### 6.2 前端单测与检查（阶段 A/B）

- formatter 纯函数：每 kind × en-US/zh-CN/ru-RU/ja-JP；缺 detail 走 Empty key；未知 kind 回退 legacy；插值正确（不用 `count` 复数键）。
- `normalizeToolCall.test.ts`：老消息（无 label/progress）输出逐字段等于现状；新消息保留结构字段。
- DOM：既有 `tests/unit/chat/MessageToolGroupSummary.dom.test.tsx`、`tests/unit/renderer/messageToolGroupSummary.dom.test.tsx`、`MessageToolCallImage.dom.test.tsx`、`toolStepsI18n.dom.test.tsx` 保持全过；新增老消息中文界面仍显示 legacy 英文、结构化消息切语言本地化；workflow 旧卡 fallback / 新卡渲染；tool_group 条目结构化。
- i18n：13 locale 新键齐全非空、`generate-i18n-types.js` + `check-i18n.js` + `tsc` + `oxlint` + `oxfmt`。

### 6.3 真机验收（MT-125）

- 阶段 A 新会话直连工具步骤标签随界面语言切换；老会话保持英文原样；阶段 B 工作流卡标题/roster 随语言；混合列表不串；记录语言切换与截图（详见 `docs/fork/MANUAL-TESTS.md` MT-125）。

### 6.4 验收标准

- 后端现有 legacy 字符串测试全部保持通过 + 新增 label/progress 测试；无 DB 迁移；json_patch 存留测试通过。
- 前端老消息 DOM 行为逐字节不变；新消息在 zh-CN/en-US 输出不同且切语言即时刷新；13 locale 键齐全；`check-i18n` exit 0。
- 真机：老会话步骤区仍为原英文；新会话切语言后步骤行与工作流卡本地化；模型 description 保持原语言；无标记/错译/串条。

## 7. 风险与未验证

- **兼容矩阵**：新后端+旧前端 / 旧后端+新前端 / 旧 DB 行均需回归；渠道/IM 出站是否序列化 tool_call/tool_group **未验证**（保留 legacy 字段可兜底）。
- **json_patch 删除语义**：漏加 `skip_serializing_if` 会让终态帧删掉结构化字段（需 DB 单测 + 真机落库核对）。
- **双写漂移**：label 与 legacy name 必须同源 helper，否则旧前端/新前端表现不一致。
- **语言切换响应**：组件必须用 `t` 实时渲染，禁止在 `normalize*` 缓存翻译结果。
- **payload 体积**：工作流 500ms 刷新重复携带 roster（与 legacy 文本同量级为推断，需实测）。
- **模型文本预期**：description/subject/phase title 等保持原语言；若用户期望全 locale 界面需产品确认（Lead 已决定不翻译）。
- **compact 截断**：detail 截断 96 字符远小于 4096 预览阈值（推断安全，未真机）；`startup_recovery` 保留新字段需测试。
- **未验证**：阶段 A/B/C 已实施（阶段 C 未真机）；模型真实输出分布、ACP 第三方 `title` 全集、aionrs 工具名集合、WS/DB 真实 payload 体积、真实 i18next 语言切换、真实 CLI 多 Running 帧/迟到帧、真实 CLI Workflow 捕获、真机 MT-125 均未验证；13 locale 文案待人工校对；全量门禁未跑。

## 9. 实施记录（阶段 A，2026-12-15）

### 9.1 后端（AionCore `d7b224c7`）

- 提交：`d7b224c7 feat(agent): add structured tool step labels for claude and codex (REQ-035 Part 2A)`（父 `c33fc8e9`，22 文件 +1265/−60，无 AI 签名）。
- 改动域：`crates/aionui-session/src/event.rs`（`ToolStepLabel`/`ToolStepKind` 定义，16 kind：run/read/edit/write/search/glob/fetch/skill/list_files/agent/task_create/task_update/stop_task/message/monitor/raw；`kind` 必填，其余字段 `Option` + `skip_serializing_if = "Option::is_none"`；`legacy_name` 单一 helper 渲染）、`adapter/claude.rs`（`tool_call_display` 双出 label + legacy name）、`backend/codex_conn.rs`（`command_execution_display`，action_count>1 追加）、`protocol/events/tool_call.rs`（`ToolCallEventData.label: Option<ToolStepLabel>` skip None）、`session_agent.rs`（首帧透传 label；终态/增量帧 `label: None` 不带 null；`stamp_tool_name` 保留 label）、`workflow_progress.rs` 等构造点补 `label: None`；`aionui-db` 增 merge-patch 测试（首帧带 label → 终态帧后保留，`upsert_message_merge_patch_retains_tool_step_label`）。
- 测试与检查（实施日志 + 复核核对）：RED session 定向 `1 passed; 5 failed; 655 filtered` / codex `3 passed; 3 failed; 655 filtered`、agent `0 passed; 1 failed; 1127 filtered`；GREEN 定向全过；全 lib：`aionui-session` `661 passed`、`aionui-ai-agent` `1128 passed`、`aionui-db` `396 passed`（含 merge-patch 用例）；`cargo fmt --all -- --check` exit 0、`cargo clippy -p aionui-session -p aionui-ai-agent -- -D warnings` exit 0（P5-749 复核复跑 session lib 661、定向 label/stamp/merge-patch 全过）。

### 9.2 前端（AionUi `4f5ed027a` + `90a856830`）

- 实施提交：`4f5ed027a feat(i18n): render structured tool step labels (REQ-035 Part 2 stage A)`（22 文件 +1178/−45）——新增 `packages/desktop/src/common/chat/toolStepText.ts`（`ToolStepLabelDto`/`ToolStepProgressDto`/纯函数 `formatToolLabel(label,t)`）；`normalizeToolCall.ts`/`chatLib.ts` 增可选 `label`/`progress`/`groupEntryProgress`（仅在存在时写入，老消息输出逐字段相等）；`MessageToolGroupSummary.tsx`/`MessageToolCall.tsx` 用 `useTranslation().t` 实时格式化；`i18n-keys.d.ts` + 13 locale `conversation.json` 各 35 个 `toolSteps.label.*` 键（含 `status.completed`/`in_progress`/`pending`、`actionCount`）；新增/更新 `tests/unit/chat/toolStepText.test.ts`、`normalizeToolCall.test.ts`、`tests/unit/renderer/toolStepsI18n.dom.test.tsx`。
- 复核阻断修复：`90a856830 fix(i18n): align tool step labels with backend contract (REQ-035)`（16 文件 +167/−47）——`stop_task` 改为读后端 `task_id`（`toolStepText.ts:172-181`，13 locale `stopTask` 模板改 `{{id}}`），旧测试形状同步改 `task_id` 并补 DOM；低项口径：`detail_source=description` 裸文本、`agent`/`task_create` 裸 detail、空 detail 回退 legacy（`agent`/`task_create`/`message`/`stop_task`）、`monitor` 归一 `run` 模板、en-US 带参/Empty 模板对齐 `legacy_name`、`action_count>1` 追加本地化动作数；未用键保留非空。
- 测试与检查：RED（更新测试后修复前）`Tests 5 failed | 21 passed (26)`；GREEN 6 个定向文件 `Test Files 6 passed (6); Tests 62 passed (62)` exit 0（`toolStepText`、`normalizeToolCall`、`toolStepsI18n.dom`、既有 Summary 两测、`MessageToolCallImage`）；相关 `messageList` 2 文件 `21 passed`；`tsc --noEmit` exit 0、`check-i18n.js` exit 0（仅既有 warning）、`oxlint` 3 文件 `0 warnings and 0 errors`、`oxfmt --check` exit 0。

### 9.3 复核记录

- P5-749 独立复核：**不通过（1 项阻断）**——`stop_task` 字段错配（后端 id 在 `task_id`，前端只读 `detail` 丢 id），另列 `detail_source`/en-US 文案口径低项（`%TEMP%\verify-req035-2a\report.md`）。
- P5-750 修复（AionUi `90a856830`）后，P5-751 独立复核：**通过**——阻断与低项全部关闭、无回归；自跑 vitest 62 passed、`check-i18n`/`tsc`/`oxfmt` exit 0、AionCore `aionui-session` lib 661 passed（`%TEMP%\verify-req035-2a-fix\report.md`）。

### 9.4 风险与未验证（阶段 A 剩余）

- 未真机验证 MT-125（pending）；fork.41 起包含（需含新提交的新包），待真机。
- 13 locale 新文案待人工校对；真实 i18next 语言切换/插值未在桌面验证（测试用 mock `t`）；真实 CLI 多 Running 帧 / 迟到 Running 帧对 label 存留未抓包；渠道仅消费 legacy `name`/`status`（`message_service.rs:238-241`，已核实不消费 label）。
- 未跑全量门禁；阶段 A 时点 B 未实施（现已实施，见 §10）；阶段 C 已实施（§11，未真机）；未改 DB schema/无迁移。

## 10. 实施记录（阶段 B，2026-12-15）

### 10.1 提交与改动域

- 后端：AionCore `7a88b691 feat(agent): add structured workflow progress for cards and tool groups (REQ-035 Part 2B)`（父 `d7b224c7`，15 文件 +1172/−17，无 AI 签名）。
- 前端：AionUi `18d551565 feat(i18n): render workflow progress from structured fields (REQ-035 Part 2 stage B)`（23 文件 +940/−26）+ 补正 `42527e10c fix(i18n): group workflow roster agents by phase (REQ-035 Part 2 stage B)`（4 文件 +303/−16）。
- 后端要点：`protocol/events/tool_call.rs` 增 `BackgroundTaskKind`、`ToolProgress`（internally tagged `kind`：`background_task`/`workflow`）、`WorkflowPhaseProgress`、`WorkflowAgentProgress`（含 `phase_index`/`phase_title`）、`WorkflowToolSummary`、`ToolGroupEntryProgress`（9 扁平字段）与 `ToolCallEventData.progress`/`ToolGroupEntry.progress`（`default + skip_serializing_if=None`；无 null）；`workflow_progress.rs` 单一 ledger 数据源同时产出 legacy 渲染与 `progress`（description 空/纯空白/等于 `tool_name` 省略且不 elide；tokens 为有值之和、全缺省省略；phases 声明 ∪ agent 引用按 index 升序去重；`render_entries` 附 entry progress）；`session_agent.rs`/`background_stream.rs`/`stream_relay.rs` 透传并落库/转发；其它构造点 `progress: None`。
- 前端要点：`toolStepText.ts` 新增 `formatToolProgress`/`formatToolGroupEntryProgress`（background headline/clock；workflow 标题/roster phase 分组，未匹配 agent 追加最后；`shortModel`/`— tok`/`?`/`lastTool`/`toolsCount`/`x.xs`；缺/未知 progress 返回 undefined）；`chatLib.ts`/`normalizeToolCall.ts` 透传 `progress`/`groupEntryProgress`；`MessageToolCall`/`MessageToolGroupSummary`/`MessageToolGroup` 全部 `formatted ?? legacy`，`useTranslation().t` 实时渲染；13 locale `conversation.toolSteps.workflow.*` 14 键（`bgTask/subagent/headlineWithDesc/headline/headlineWithClock/phaseWithProgress/agentsCount/tokens/toolsCount/seconds/phaseLine/agentLine/phaseTag/lastTool`）+ `i18n-keys.d.ts` 同步。

### 10.2 测试与复核证据

- 后端：RED `workflow_progress` 定向 `20 passed; 6 failed; 1112 filtered`；GREEN ai-agent lib `1138 passed`（`final_agent_lib.log`）、conversation background_stream `27 passed`、db 定向 `2 passed`（含 `upsert_message_merge_patch_retains_tool_progress`）；`workflow_progress.rs` legacy 18 条测试原样保留、当前 24 条；`cargo fmt --all -- --check` exit 0、`clippy -p aionui-ai-agent -p aionui-conversation -p aionui-db -- -D warnings` exit 0（复核自跑）。
- 前端：实现者定向 7 文件 `86 passed` → phase 分组补正 RED `3 failed | 20 passed (23)` → `51 passed`，最终 8 文件 `92 passed`（`%TEMP%\req035-part2-b-frontend*` 日志）；相关 `messageList` 2 文件 `21 passed`；`node scripts/check-i18n.js` exit 0（仅既有 warning）、`tsc --noEmit` exit 0、`oxfmt --check` 9 改动文件 exit 0、`oxlint` 0 errors（6 条 no-shadow warning 在 `MessageToolGroup.tsx` 既有代码）。
- P5-757 只读独立复核（`%TEMP%\verify-req035-2b\report.md`）：**通过，无阻断**；前后端 progress 字段契约逐项一致、legacy 字节未变、无 null 输出、phase 分组与 fallback 正确；自跑 Rust 定向全 passed + fmt/clippy exit 0、AionUi 定向 vitest 7 文件 `88 passed`、check-i18n/tsc/oxfmt exit 0、oxlint 0 errors。

### 10.3 低项/观察（P5-757，非阻断，记录待后续）

1. **DB json_patch 嵌套 progress 缺省键残留（P5-1045 AionCore 侧已修，`a60b2a26`）**：`sqlite_conversation.rs` merge-patch 对对象递归合并，若某帧 `phase`/`agent_label` 有值、后续 focus 变化的帧缺省（skip None），DB 旧键保留；live WS 为整对象替换，重载后可能短暂显示上一帧 phase/label（agents 数组整体替换仍正确）。现有 DB 测试仅覆盖终态整省 progress。**修复**：`sqlite_conversation.rs:140,151` 入站帧带 `$.progress` 时 `json_patch(json_patch(messages.content, json_object('progress', json('null'))), excluded.content)` 整对象替换（不带 progress 的终态帧保持原 `json_patch` 保留旧 progress）；测试 `:2825 upsert_message_replaces_nested_tool_progress_when_frame_omits_keys`（批次 B1 已过）。
2. **unmatched agent 排序与 legacy 不同**：legacy `render_output` 用 `BTreeMap<Option<u32>>` 把无 phase agent 排在最前；新前端将 unmatched 追加在最后 phase 之后（`toolStepProgress.test.ts` 固化新顺序），视觉上可能看似归入最后 phase。
3. **`WorkflowPhaseProgress.title` 后端必填 vs 前端 DTO 可选（P5-1045 已改 `Option`，`a60b2a26`）**：仅前端防御性，线上不会缺省，无功能影响。**修复**：`protocol/events/tool_call.rs:81`、wire DTO `aionui-api-types/src/turn_activity.rs:325`、`conversation/turn_activity.rs:2191 convert_phase` 将 `index`/`title` 改 `Option`（`#[serde(default, skip_serializing_if="Option::is_none")]`；生产帧正常路径仍 `Some`，wire 形状不变）；测试 `tool_call.rs:526 workflow_phase_progress_tolerates_missing_optional_index_and_title`、`conversation/turn_activity.rs:2600 convert_phase_preserves_optional_index_and_title`（批次 B1 已过）。
4. **小边界（P5-1045 已修 phase.index 部分，`a60b2a26`）**：focus agent 有 `phase_title` 但 `phase_index=None` 时 `phase.index = 0`（仅描述不用于分组）→ `workflow_progress.rs:487` 不再 `unwrap_or(0)`、`:516` 写 `Some(idx)`/`Some(title)`，测试 `:1388 focus_phase_without_index_omits_index_instead_of_fabricating_zero`（批次 B1 已过）；`formatClock` 缺省 `00:00` 而非回退 legacy（后端卡帧恒带 `elapsed_ms`；属 AionUi 前端 `toolStepText.ts`，本轮未做）；background 结构化 description 原样不截断（legacy headline elide 48 字符；既有契约，单测 `background_progress_carries_raw_desc_and_elapsed_ms` 断言有意设计，不改）。

### 10.4 风险与未验证（阶段 B 剩余）

- MT-125 真机 pending；fork.41 起包含（需含 AionCore `d7b224c7`+`7a88b691`、AionUi `90a856830`+`42527e10c` 的新包），待真机。
- 真实 CLI Workflow 捕获/真实工作流卡与 roster 语言切换/重载后 DB 行渲染未真机；真实 i18next 切换/插值未在桌面验证（测试 mock `t`）；13 locale 文案待人工校对；payload 体积未实测；全量门禁未跑（仅定向 + fmt + clippy 相关 crate）；阶段 C 已实施（§11，未真机）；未改 DB schema/无迁移。

## 11. 实施记录（阶段 C，2026-12-21）

### 11.1 提交与改动域

- 前端：AionUi `03a684c6ac5d76459c804754672ef8364a14491b` `fix(acp): localize ACP tool card labels and param summary (REQ-035 stage C)`（父 `de9ceb678`，21 文件 +381/−27，无 AI 签名，未 push）。
- 改动：`MessageAcpToolCall.tsx` 固定词→`acp.toolCall.status.pending`/`inProgress`（`:27,29`）、`acp.toolCall.kind.edit`/`read`/`execute`（`:95,97,99`）、`acp.toolCall.unknownFile`（`:46`）、`acp.toolCall.toolCallId`（`:188`，`{{id}}`）；`normalizeToolCall.ts` `buildParamSummary(kind, rawInput?, t?)`（`:119`）+ `joinIn`（`:121-123`，无 `t` 返回 legacy `in ${target}`），search/grep（`:135-136`）与 glob（`:142`）改用之；`normalizeAcpToolCall(message, t?)`（`:169`）/`normalizeToolMessages(messages, t?)`（`:252`）；`MessageToolGroupSummary.tsx:80,187` 与 `TurnActivityRowDetail.tsx:550` 传 `t`（`:326` 仅取 length 未传不影响）。
- i18n：13 份 `acp.json` 各 +8 键（`:32` 起 `toolCall`：`status.pending`/`status.inProgress`/`kind.edit`/`kind.read`/`kind.execute`/`unknownFile`/`toolCallId`/`in`；en-US 原文不变 `Pending`/`In Progress`/`File Edit`/`File Read`/`Shell Command`/`Unknown file`/`Tool Call ID: {{id}}`/`in {{target}}`；zh-CN `待处理`/`进行中`/`编辑文件`/`读取文件`/`Shell 命令`/`未知文件`/`工具调用 ID：{{id}}`/`在 {{target}} 中`；其余 11 语补译）；`i18n-keys.d.ts:26-33` +8 键。

### 11.2 测试与证据

- P5-1089 回报口径（本记录未重跑）：3 个测试文件——`tests/unit/chat/MessageAcpToolCall.dom.test.tsx`（更新 kind fallback/status 断言 + 新增 toolCallId、unknownFile 2 用例，mock `t` 支持 `id` 选项）；`tests/unit/common/normalizeToolCall.test.ts` 新增 2 用例（有 t 本地化 `in`、无 t legacy）；新增 `tests/unit/chat/acpToolCallLocales.test.ts` 3 用例（13 locale 8 键非空、占位符与 en-US 一致、en-US 原文不变）。
- 定向 vitest 7 文件 69 passed；回归 53 文件 850 passed；`tsc --noEmit` 0；`node scripts/check-i18n.js` 通过；`oxfmt` 过；oxlint 仅既有 warning（`normalizeToolCall.ts:199 _compact` 前移，oxlint 仅跑变更文件）。

### 11.3 未验证/边界

- 未真机/未联 AionCore ACP 帧真实渲染；除 en-US/zh-CN 外译文未人工校对（仅键/占位符完整性校验）；无 `t` 的调用仍回退 legacy 英文；antigravity subagent 文案不在本任务范围未改；未出包（fork.63 不含 `03a684c6a`，待下次出包）。
