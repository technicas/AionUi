# 工具步骤标签结构化与多语言（REQ-035 Part 2，方案 A）

关联：REQ-035（见 [ISSUES.md](../ISSUES.md#req-035)），Part 1 见 `ISSUES.md` REQ-035 实施与验证。设计依据：P5-745 只读设计（`%TEMP%\req035-part2-design\report.md`，2026-12-15）与 Lead 采纳决定（P5-746 文档先行）。**状态：Part 2 设计已定稿、文档先行，尚未实施**（Part 1 已实施 AionUi `40a06964e`，待 MT-124）。事实基线：AionCore `c33fc8e9`、AionUi `403bd30b6`（2026-12-15）；下文行号除注明外基于该基线，实施后回写。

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

### 3.2 工作流进度卡与 tool_group（阶段 B）

legacy `description`/`output` 保留不动；同一帧增可选结构化 `progress: Option<ToolProgress>`（`#[serde(default, skip_serializing_if = "Option::is_none")]`）：

```jsonc
"progress": {
  "kind": "background_task",
  "task_kind": "bg_task" | "subagent",
  "task_id": "bdyspm202",
  "description": "Sleep 15 seconds", // 模型/参数文本，仅在 desc != tool_name 时非空
  "elapsed_ms": 9000
}
"progress": {
  "kind": "workflow",
  "phase": { "title": "Run", "index": 1, "done": 1, "known": 2 },
  "agent_label": "run:A",
  "agents_count": 2,
  "tokens": 2000, // u64；null 渲染 "—"
  "elapsed_ms": 9000,
  "phases": [ { "index": 1, "title": "Run", "done": 1, "known": 2 } ],
  "agents": [ { "label": "run:A", "model": "opus-4-8", "done": true, "tokens": 2000,
                "tool_calls": 3, "last_tool": { "name": "Read", "summary": "/a/b/x.ts" },
                "duration_ms": 1234 } ]
}
```

- `ToolGroupEntry` 增可选 `progress: Option<ToolGroupEntryProgress>`（agent 字段 + `phase_index/title`），legacy `description` 保留；`persist_tool_group` 整数组全量替换，字段随数组落库。
- 前端优先用 `progress` 渲染标题与展开 roster（`elapsed_ms` 本地格式化 mm:ss，tokens 按现有 `fmt_tokens` 规则格式化为 `1.2k` 等，`—`/`?` 保留符号或按 locale 文案）；无 `progress` 走 legacy `description`/`output` 文本。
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
- 13 locale 新文案由前端工程师补齐，**标注待人工校对**（不承诺机翻即终稿）。

## 5. 阶段范围与不做项

| 阶段  | 范围                                                                                                                                                                                                                                                                                                                                                                              | 本期                                  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| **A** | 直接工具步骤标签：AionCore `ToolCallEventData.label`（kind 枚举 + detail/detail_source/task_id/status/action_count；legacy name 由同一 helper 渲染逐字节不变）+ `claude.rs`/`codex_conn.rs` 产出；AionUi 纯 formatter + `normalizeToolCall` + `MessageToolGroupSummary`/`MessageToolCall` + 13 locale（`conversation.toolSteps.label.*` 整句模板，插值避免 `count` 复数键）+ 测试 | 实施（设计先落文档，Lead 放行后实施） |
| **B** | 工作流卡/roster/tool_group 结构化 `progress`（`background_task`/`workflow`；`ToolGroupEntry.progress`）；前端按 locale 渲染，legacy fallback                                                                                                                                                                                                                                      | 实施（同上）                          |
| **C** | ACP 前端硬编码词（`File Edit`/`File Read`/`Shell Command`/`Pending`/`In Progress`、`buildParamSummary` 的 `in`）与 antigravity subagent 文案（`subagent_display_name` 等）                                                                                                                                                                                                        | 后续排期，本期不做                    |

- 本期明确不做：DB schema 迁移；老消息回溯重译/启发式英文解析；模型自由文本翻译；aionrs 工具原生名翻译；`MessageAcpToolCall` 固定词（阶段 C）。
- 不提前占版本号；验收版本口径写「需含新提交的新包；fork.40 不含」。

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
- **未验证**：未实现任何代码；模型真实输出分布、ACP 第三方 `title` 全集、aionrs 工具名集合、WS/DB 真实 payload 体积、真机语言切换均未验证；13 locale 文案待人工校对。
