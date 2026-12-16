# Turn Activity：统一活动头与实时分步列表（REQ-037）

关联：REQ-037（见 [ISSUES.md](../ISSUES.md#req-037)）；设计依据 P5-792 只读设计（`%TEMP%\turn-activity-design\report.md`，2026-12-16）与 Lead 确认的 10 个拍板点（见 §1.2）；参考 P5-787/P5-786 Claude Desktop 静态分析。**状态：open（阶段 1 已完成实施并经 P5-813 复核通过；阶段 2/3 未实施；用户已批准「服务端单一折叠器」最优方案，非前端拼装；按 P5-801 修订为**系统设置双展示模式：经典（默认）/ 活动摘要**，两种模式共用同一份消息与 TurnActivity 数据）；版本口径「需含 AionCore b3e9eeb5 + AionUi 2de717c76 的新包；fork.44 不含」；MT-128 真机待验证**。基线：AionCore 迁移最新 `045_channel_processed_messages.sql`（下一个 `046`）、AionUi HEAD `723b0ed3f`（2026-12-16）；13 locale 清单 `zh-CN/en-US/ja-JP/zh-TW/ko-KR/tr-TR/ru-RU/uk-UA/pt-BR/de-DE/es-ES/fr-FR/fa-IR`。

## 1. 背景、目标与拍板点

### 1.1 目标

- 现状：每个 turn 的思考、工具调用、工作流/子代理、计划、权限等由独立消息行/卡片呈现，跨后端（Claude 直连 CLI、Codex、aionrs、ACP lane、Antigravity）形态不一致，无统一「当前在做什么」活动头与可展开时间线，前端只能各自拼装。
- 目标：新增 **Turn Activity 一等数据模型**——服务端在 `aionui-conversation` 的 `StreamRelay` 处用单一折叠器 `TurnActivityTracker` 旁路观察所有 `AgentStreamEvent`，产出统一 `TurnActivity`（`header` + 有序 `blocks`），WS 节流推送完整快照并持久化到新表。
- **双展示模式（P5-801，用户 2026-12-16 拍板）**：系统设置新增「会话展示模式」——**经典**（默认，完全保持现有思考卡/工具步骤卡/计划块展示，不隐藏任何旧组件）与**活动摘要**（TurnActivityHeader + Panel 统一展示，隐藏该 turn 被覆盖的旧 thinking/tool_call/tool_group/plan 行）。后端照常生成/推送/持久化 TurnActivity，前端仅按设置切换渲染器；两种模式共用同一份消息数据与 TurnActivity 数据，切换立即生效、互不冲突；旧历史消息在两种模式都正确 fallback（无 activity 走旧组件）。

### 1.2 Lead 确认的 10 个拍板点

1. **WS 事件名**：`message.turnActivity`（独立于 `message.stream`，快照带 `revision`/`seq`）。
2. **持久化**：新表 `turn_activities` + 迁移 `046_turn_activity.sql`（核对当前迁移最大号 045）；`PK(conversation_id, turn_id)`、FK CASCADE、`header_json`/`blocks_json`/`revision`/`status`/timestamps/`truncated`；不内嵌 `list_messages`；旧历史无行沿用旧组件。
3. **权限阻塞态不自动展开**（头部显示 `WaitingApproval`/需要批准，与既有权限卡联动）。
4. **思考摘要粒度**：thinking 首行（≤200，去尾标点）→ 并行工具时 `Thinking`；行内可展开原文（原生 summary 档位保留为占位，当前 Claude CLI 2.1.347 不发射，见 §5）。
5. **旧历史不合成/不回填**（前端旧组件 fallback）。
6. **保留策略**：随 `messages`/conversation CASCADE 清理；单 turn JSON ≤256 KiB 超限截断 `truncated`；不存工具入参/输出/思考全文，仅摘要 + `detail_ref`。
7. **系统设置双展示模式（P5-801）**：「会话展示模式」= **经典（默认）** / **活动摘要**；经典模式完全保持现有思考卡/工具步骤卡/计划块，活动摘要模式才使用 TurnActivityHeader + Panel 并隐藏被覆盖旧行；后端照常生成/推送/持久化，前端仅按设置切换渲染器；切换立即生效；设置持久化（刷新/重启保留）；内部 kill switch/feature flag 仍保留用于回退，但不再是唯一开关。
8. **aionrs/ACP 标题本地化**：固定词走 13 locale（`conversation.turnActivity.*`），工具名/模型文本不译；派生规则与 REQ-035 `label` 一致。
9. **授权最小真机抓帧验证（已完成 P5-798）**：Claude CLI 2.1.347 5 次运行中 `tool_use_summary`/`thinking_summary_delta`/`tool_progress` 均 0 次出现；阶段 1 **不依赖三类帧**，Claude 走既有 thinking/工具 label 派生（详见 §5，报告已归档 `D:\doc-center\01-oa-dev\notes\2026-12-16-claude-cli-2-1-347-frame-capture.md`，commit `a6d0112`）。
10. **渠道/团队隐藏咨询回合**：不产生用户可见 TurnActivity（`hidden` 标记并在前端忽略、不持久化或按现有 hidden 语义）。

## 2. 架构与数据流

```text
backend adapter/conn (claude / codex / acp / aionrs / antigravity)
   │  SessionEvent / AgentStreamEvent（既有 + 新原生信号）
   ▼
aionui-conversation::StreamRelay
   ├─ 既有：message.stream + messages 落库（完全不变）
   ├─ 新：TurnActivityTracker.observe(&event)   ← 单一折叠器（header/blocks/throttle/seq）
   │       ├─ WS：message.turnActivity 节流完整快照（首帧/新块/状态/标题/终态立即）
   │       └─ DB：ITurnActivityRepository.upsert（去抖 ~500ms，终态同步 flush）
   └─ 历史 API：GET /api/conversations/:id/turn-activities（分页）与单条快照
```

- **放置**：共享线缆/存储 DTO `AionCore/crates/aionui-api-types/src/turn_activity.rs`（无 axum 依赖，serde snake_case，`Option` 字段 `skip_serializing_if = "Option::is_none"`，不输出 null）；折叠/头部算法 `AionCore/crates/aionui-conversation/src/turn_activity.rs`（纯逻辑可单测）；`stream_relay.rs` 持有 tracker 旁路观察全部事件；仓储 `ITurnActivityRepository` 在 `aionui-db`，SQLite 实现 `repository/sqlite_turn_activity.rs`。
- 覆盖范围：Claude 直连 CLI、Codex、aionrs、ACP lane、Antigravity 全部在后端 adapter/conn 产出事件并汇入 `StreamRelay`，**一处折叠**覆盖全后端；adapter 只补缺失原生信号（Claude 三类帧）。
- 不改既有：`message.stream` 帧结构/落库/旧 UI 组件不动；`TurnOutputDelivery`/渠道 relay 不动；不把 activity 塞进 `messages` 表或 `WorkflowProgress`；不迁移旧 `tool_call`/`tool_group`/`thinking`/`plan` 消息路径。
- 隐藏回合：渠道入站/团队内部 consult 等隐藏回合不产生用户可见 TurnActivity（`hidden` 标记并在前端忽略、不持久化或按现有 hidden 语义；实施时核对 `turn_orchestrator.rs`/`background_stream.rs` 过滤点）。

## 3. Schema 与契约

### 3.1 TurnActivity DTO（`aionui-api-types/src/turn_activity.rs`）

```rust
pub struct TurnActivity {
    pub schema_version: u32,            // = 1
    pub conversation_id: String,
    pub turn_id: String,
    pub assistant_msg_id: Option<String>, // 主 assistant 文本消息 id（旧 fallback 关联）
    pub started_at_ms: i64,             // 用户消息 created_at（无则 Start 时刻）
    pub ended_at_ms: Option<i64>,
    pub status: TurnActivityStatus,     // running|done|failed|denied|blocked|stopped
    pub revision: u64,                  // 单调递增（每次内容变化 +1；= seq）
    pub header: TurnActivityHeader,
    pub blocks: Vec<TurnActivityBlock>, // 按首次出现 seq 稳定排序
    pub truncated: bool,
}
```

- `TurnActivityHeader { title_kind, title_text?, title_label?(ToolStepLabel), raw_tool_name?, title_source, elapsed_ms?, step_count, counts, title_rev }`。
- `TurnActivityBlock { id, seq, kind, status, started_at_ms, ended_at_ms?, parent_id?, title_kind?, title_text?, label?, raw_name?, description?, detail_ref?, progress?, group_kind?, children[] }`。
- `kind = thinking | text_note | tool_call | tool_group(parallel_tasks|workflow) | task_plan | subagent | background_task | permission | status | error`；`ActivityDetailRef { message_id?, call_id?, source? }`；`ActivityProgress = Tool(ToolProgress)`（复用 REQ-035）或 `Parallel { total, running, done, failed }`。
- `HeaderTitleKind`: `Thinking` / `Working` / `ThinkingParallel` / `ParallelTasks` / `Plan` / `ToolStep` / `ToolUseSummary` / `ThinkingText` / `WaitingApproval` / `WorkedFor` / `CompletedSteps` / `Failed` / `Stopped` / `Denied` / `Blocked`。
- `TitleSource`: `ThinkingSummary` / `ThinkingFirstLine` / `ThinkingParallel` / `ToolUseSummary` / `ToolLabel` / `ToolName` / `ToolGroup` / `ParallelTasks` / `Plan` / `TextNote` / `Fallback` / `Completed` / `Status`。
- 新增原生信号 DTO：`ToolUseSummaryEventData { tool_use_id, summary }`、`ThinkingSummaryEventData { item_id, summary }`、`ToolProgressEventData { tool_use_id, tool_name?, parent_tool_use_id?, elapsed_time_seconds?, heartbeat? }`。

### 3.2 块 id 与来源映射

| kind              | id 规则                                       | 数据来源                                                                                                                                                                             | status 映射                                                                                                                                                                                                                         | `detail_ref`     |
| ----------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `thinking`        | `think:{segment_id}`                          | `AgentStreamEvent::Thinking`；原生 `ThinkingSummary` 更新 `title_text`                                                                                                               | delta→running；done→done；未 close→stopped                                                                                                                                                                                          | 思考消息行 id    |
| `text_note`       | `text:{segment_id}`                           | `Text` 段（段关闭时写前 512 字符）                                                                                                                                                   | running/done/stopped                                                                                                                                                                                                                | 文本段 id        |
| `tool_call`       | `call_id`                                     | `ToolCall` Running/Completed/Error/Canceled；`label` 复用；`ToolUseSummary` 更新标题；`ToolProgress` 更新 elapsed/heartbeat                                                          | Running→running；Completed→done；Error→failed；Canceled→stopped；拒绝→denied                                                                                                                                                        | call_id          |
| `tool_group`      | 工作流容器 `call_id`；并行 `parallel:{round}` | `ToolProgress::Workflow`/`ToolGroup`；同时 ≥2 running ToolCall 自动成组                                                                                                              | 聚合子项                                                                                                                                                                                                                            | call_id          |
| `task_plan`       | `plan:{msg_id}`                               | `Plan` 事件                                                                                                                                                                          | done                                                                                                                                                                                                                                | plan 消息行      |
| `subagent`        | `subagent:{ref}`                              | `SubagentUpdate`/`SubagentDetail`/`WorkflowPhase`                                                                                                                                    | running/done/failed/stopped                                                                                                                                                                                                         | 容器 call_id     |
| `background_task` | `bg:{task_id}`                                | `ToolProgress::BackgroundTask`/task 帧                                                                                                                                               | running/done/failed/stopped                                                                                                                                                                                                         | 容器 call_id     |
| `permission`      | `perm:{request_id}`                           | `Permission`/`AcpPermission`/`Ask`；显式决议 `PermissionResolved（allow/deny）`/`AskResolved`（阶段 1 接线：session 泵 → `AgentStreamEvent` → `StreamRelay` → `resolve_permission`） | pending→blocked；显式 allow/answer→done；显式 deny/decline→denied；未决不因后续 agent 输出改判、保持 blocked 至终态（无决议时 `finish` 不把 pending 标 done；`Denied` 终态标 denied，其余终态保留 blocked 并计入 `counts.blocked`） | 权限/问题消息 id |
| `status`          | `status:{seq}`                                | `AgentStatus`/`Tips`/`Notice`                                                                                                                                                        | 按级别                                                                                                                                                                                                                              | —                |
| `error`           | `error:{seq}`                                 | `Error`/`TurnResult is_error`                                                                                                                                                        | failed                                                                                                                                                                                                                              | —                |

- 重复/乱序事件按 id upsert 幂等；孤立 tool result 建占位块等 call 帧补全；`revision` 仅在快照内容变化时 +1。

- **权限/问题状态机与 `PermissionResolved` 接线口径（P5-811 已接线，P5-813 复核通过）**：
  - 目标状态机：权限/Ask 到达 → 块 `blocked`、turn `status=blocked`（头部 `WaitingApproval`）；仅显式决议事件可改判：`allow`/answer → 块 `done` 且 pending 清空后 turn 恢复 `running`，`deny`/decline → 块 `denied` 且计入 `counts.denied` 后恢复 `running`；**未决权限不因后续 agent 输出（thinking/text/tool）改判，保持 `blocked`**；`Unknown`/无决议保持 `blocked` 直至终态（`finish` 不臆造 `done`；`Denied` 终态把 pending 标 `denied`，其余终态保留 `blocked` 并计入 `counts.blocked`）。
  - 已实现协议与链路：`SessionEvent::{PermissionResolved, AskResolved}` 增 `ResolutionDecision { Allow, Deny, Unknown(default) }`（`event.rs`，snake_case，旧帧缺字段反序列化为 `Unknown`）；session 泵生产者 → `translate_event` 映射内部 `AgentStreamEvent::{PermissionResolved, AskResolved}`（不进入 `message.stream`、不落库、不算用户可见输出）→ `StreamRelay::apply_activity_resolution` → `TurnActivityTracker::resolve_permission`；生产路径 `ConversationService::confirm` → `AnswerPermission`/`AnswerAsk` → 后端事件，request_id 对齐 `perm:{request_id}` 块。
  - 各后端能力（P5-813 核实）：
    - **Claude 直连 CLI**：已接线 allow/deny（`answer_permission` Approved/AllowAlways→Allow、Denied→Deny；`answer_ask` answers Some→Allow、None→Deny）；`AskResolved` 仅 Claude 直连生产；retraction（`control_cancel_request`）为 `Unknown`，块保持 `blocked` 至终态。
    - **ACP 两条 lane**（in-process `AcpAgentManager`+`PermissionRouter` 与 `AcpSessionBackend`）：已接线 allow/deny；`PermissionRouter` 以 `tool_call.tool_call_id` 为 request_id 对齐；`AcpSessionBackend` 按 offered option kind 判 reject→Deny / 其他→Allow。低项：`selected` option_id 不在 offered 时默认 Allow（正常前端只传 offered option，实际不可达；阶段 2 改 Unknown/Deny 防御）。
    - **Antigravity**：已接线 allow/deny（确认 Approved/AllowAlways→Allow、Denied→Deny；超时/应答者丢失→Deny；`deny_all_pending`→Deny）。
    - **Codex**：当前仅 `serverRequest/resolved` → `Unknown`（无 allow/deny；`AnswerPermission` 处有 decision 但异步通知无 request_id→decision 关联）→ 审批回合保持 `blocked`/`counts.blocked`，不误标 `done`；阶段 2 补 `request_id→decision` 关联。
    - **aionrs**：无决议生产者（confirm 仅走 `approval_manager`）→ 审批回合保持 `blocked`/`counts.blocked`，不误标 `done`；阶段 2 接线，并需对齐 tracker Confirmation 块 id（当前取 `conf.id`）与 confirm 的 `call_id`。
  - `AskResolved` 仅 Claude 直连有生产者；其他后端无 Ask 流事件/决议生产者，保持未决 `blocked` 语义，阶段 2 按需补齐。

### 3.3 传输、节流与序号

- **wire**：`WebSocketMessage { name: "message.turnActivity", data: TurnActivityStreamPayload }`；`data = { conversation_id, turn_id, msg_id, user_id, origin, backend_turn_id?, hidden, kind: "snapshot", activity: TurnActivity }`（本期始终 snapshot，预留 `patch`；不使用 RFC7396 merge-patch）。
- **节流**：`TURN_ACTIVITY_THROTTLE_MS = 250`（运行期 elapsed/摘要刷新合并到窗口尾）；新块/结构/状态/标题/终态立即 flush；终态同步 flush 并关闭 `ended_at_ms`。DB upsert 去抖 500ms，终态同步。
- **序号/恢复**：`revision` 单调；前端仅应用 `revision > local.revision`；收到 `revision > local + 1` 或重连触发 HTTP resync（`GET /api/conversations/:id/turn-activities/:turn_id` 或分页接口）；旧前端不订阅 `message.turnActivity` 不受影响（实施前核对 `useAcpMessage` 默认分支不因未知事件触发计时）。
- 通道/团队/多会话沿用现有广播 + 按 `conversation_id` 过滤；前端 store `Map<conversation_id, Map<turn_id, TurnActivity>>`，可 LRU 限 20 会话。

## 4. 头部摘要算法与计时

- **运行态优先级**（第一条命中，记录 `title_source`；以现有事件为主，P5-798 抓帧后修订）：
  1. 最新 thinking 首行（既有 `ThoughtDelta`/assistant thinking 文本；去尾标点 `。.!！?？…`，≤200）→ `ThinkingText`（`title_text` 单行折叠 ≤200）。
  2. 并行工具时（运行中思考块 + 同窗口 ≥1 running tool_call）→ `ThinkingParallel`（前端本地化 `Thinking`）。
  3. 最近工具 `ToolStepLabel`（复用 REQ-035 `formatToolLabel`）→ `ToolStep`；无 label → `ToolStep` + `raw_tool_name`。
  4. `tool_group`/并行 → `ParallelTasks`。
  5. `task_plan` → `Plan`；仅 `text_note` → `Working`。
  6. 兜底 → `Working`。
  - **保留占位（当前不实施）**：`ToolUseSummary` 档位与 `ThinkingSummary` 原生 summary 档位保留为未来占位——若某版本/原生 Anthropic 模型路径实际发出 `tool_use_summary`/`thinking_summary_delta`（见 §5），再在对应位置启用；否则跳过，不影响阶段 1 标题派生。
- **阻塞态**：存在 pending Permission/Ask → 块 `blocked`、turn `status=blocked`、头部 `WaitingApproval`（需要批准；**不自动展开**，与既有权限卡联动；头部高亮提示）。`blocked` 是**进行中（非终态）**：继续计时并遵守 ≥5000 ms 才显示秒数，**不得在等待批准期间显示「等待批准 0s」停表**；显式 `allow`/answer 后恢复 `running`/块 `done`，显式 `deny`/decline 后块 `denied`；未决不因后续 agent 输出改判，保持 `blocked` 直至终态。
- **完成态**：`Done` 且 `step_count == 0` → `WorkedFor`（标题内插值停表耗时，向下取整秒，如 2.5s→`2s`）；`Done` 且 `step_count > 0` → `CompletedSteps`（`{n} steps` + 非零 failed/denied/blocked/stopped 计数后缀，如 `3 steps · 1 failed · 2 denied`；其余终态 kind 也在头部渲染计数徽标）；`Failed`/`Stopped`/`Denied`/`Blocked` 终态 → 对应 title kind，保留 `elapsed_ms` 与 counts。未决权限保留 `blocked` 时会如实计入 `counts.blocked`（接线 `PermissionResolved` 后批准/拒绝不再计 blocked）。
- **计时**：`started_at_ms` = 用户消息 `created_at`（无则 `Start` 时刻），1s tick，`document.hidden` 暂停、visible 按绝对起点重算，格式统一单位（`Intl.NumberFormat` 或 13 locale 单位键）。终态仅 `done`/`failed`/`denied`/`stopped` 四类——**`blocked` 为进行中非终态**，不停表；仅终态以 `ended_at_ms` 停表。显示规则：**运行态与阻塞态（`running`/`blocked`）≥5000 ms 才显示秒数**（等待批准期间继续计时，不得出现 0s 停表）；**终态（`done`/`failed`/`denied`/`stopped`）始终显示停表总时长，即使 <5000 ms**（`WorkedFor` 由标题承载时长不重复显示 elapsed chip；`CompletedSteps`/`Failed`/`Stopped`/`Denied`/`Blocked` 显示 elapsed chip 与 counts 徽标）。
- **本地化**：固定词 13 locale `conversation.turnActivity.*`（`working`/`thinking`/`thinkingParallel`/`waitingApproval`/`workedFor`/`steps`/`running`/`failed`/`stopped`/`denied`/`blocked`/`runningAgents`/`ranAgents`/`expand`/`collapse`/`showDetails`/`hideDetails`/`newSteps`/`truncated`/`loadMore`/`blockedHint` 等）；工具名/模型文本/ACP title/思考原文/`tool_use_summary` 永不翻译；工具 label 复用 REQ-035 `conversation.toolSteps.*` / `tools.*`。

## 5. Claude 帧抓帧结论与设计修订（拍板⑨，P5-798 → P5-799）

### 5.1 P5-798 真机抓帧结论（事实；2026-12-16，Claude Code CLI `2.1.347`）

- 5 次 headless stream-json 短会话（含长 Bash `sleep 12`）：`tool_use_summary`（含 `preceding_tool_use_ids`）、`thinking_summary_delta`（或 thinking 块 `summaries[]`）、`tool_progress`（含 `elapsed_time_seconds`/`heartbeat`）**全部 0 次出现**。
- 二进制只读 grep：`thinking_summary_delta`/`thinking_summary`/`summary_delta` **0 命中**；`--thinking-display summarized` 生效（帧含 `thinking_display:"summarized"`）但思考文本仍走既有 `stream_event.content_block_delta{type:"thinking_delta"}` 与聚合 `assistant` thinking 块（键仅 `signature,thinking,type`，无 `summaries`）。`tool_use_summary`/`tool_progress` 字符串存在（内部事件类型与生成逻辑）但含 `[sdkMessageAdapter] Ignoring tool_use_summary message` / `Ignoring tool_progress frame`（推断 SDK 适配层忽略，未反编译）。
- **额外可用信号**：`system/thinking_tokens`（`estimated_tokens`/`estimated_tokens_delta`；当前 `parse_system` 归 `AdapterSpecific`，可作未来估算/token 信号，非必需）；长 Bash 触发 `system/task_started`（`task_id/tool_use_id/run_id/task_type/description/is_backgrounded`）与 `system/task_notification`（`status/summary/duration_ms/output_file`），已被 `claude_conn.rs:2975 sniff_task` 消费，可作为 `background_task`/`subagent` 块来源。
- **限制/未验证**：本机默认模型为中转 `ccs-claude-myoa888--deepseek-flash[1m]`，未在原生 Anthropic 模型路径验证；原生条件下是否发 `tool_use_summary`/`tool_progress` 未知。报告 `%TEMP%\claude-frames-capture\report.md` 与 `fixture-shape.md`，已归档 `D:\doc-center\01-oa-dev\notes\2026-12-16-claude-cli-2-1-347-frame-capture.md`（commit `a6d0112`）。

### 5.2 Lead 决策与设计修订

1. **阶段 1 不依赖三类帧**：不新增 `ThinkingSummary` 事件/死代码；`tool_use_summary`/`tool_progress` 解析作为可选容错**推迟**到有原生模型实测证据后再定（当前设计写明暂不实施）。
2. **头部摘要算法以现有事件为主**：thinking 首行/最近 thinking（现有 `ThoughtDelta`/assistant thinking）→ `ToolStepLabel`/工具原名 → `ParallelTasks`/`Plan` → `Working`；「tool_use_summary 摘要」档位保留占位（若未来帧出现可启用，否则跳过）——见 §4。
3. **Claude 能力矩阵**改为「思考/工具 label 已有；无原生 tool summary/tool_progress」；其他后端派生不变（见 §6）。
4. **测试/Fixture 更新**：移除对三类帧的必需 fixture；可用真实捕获的 `thinking_tokens`/`task_started`/`task_notification` 脱敏 shape 作参考（`fixture-shape.md`）；阶段 1 验收仍可完成统一活动头/分步列表（标题派生自 thinking/工具标签）。
5. **未验证项**：如要原生 summary/tool*progress 支持，需用户在真实 Anthropic 模型环境按同命令复测（§13）；源码现状 `claude.rs:852 parse_stream_event` 仅处理 `text_delta`/`thinking_delta`，`* => Vec::new()`，未知顶层帧落 `AdapterSpecific`，本修订不改这些既有路径；`session_agent.rs` translate 也无需新增三类变体。
6. **权限决议事件补充（P5-810→P5-811/P5-813）**：抓帧只覆盖思考/工具三类帧；权限侧 `SessionEvent::{PermissionResolved, AskResolved}` 已增 `ResolutionDecision { Allow, Deny, Unknown(default) }`，Claude 直连/ACP 双 lane/antigravity 已接线 allow/deny，经 `translate_event` → `StreamRelay` → `tracker.resolve_permission` 生效（`AskResolved` 仅 Claude 直连）；codex/aionrs 仍保持 `blocked` 限制与阶段 2 范围见 §3.2/§6/§15。

## 6. 后端能力矩阵

| 后端            | 现有事件/资产                                                                                                                                                                                                                                                                                 | 活动块来源                                                                       | 头部降级来源                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Claude 直连 CLI | `ThoughtDelta`（既有 `thinking_delta`；`--thinking-display summarized` 生效但不发 summary 帧）、`ToolCall`+`ToolStepLabel`、`ToolResult`、`Plan`、`Permission`/`Ask`、`task_*`→`Subagent*`/`WorkflowPhase`、`WorkflowProgress`；**无原生 tool_use_summary/tool_progress（P5-798 抓帧 0 次）** | thinking/tool/tool_group/plan/subagent/background/permission/status/error 全种类 | thinking 首行 / `ToolStepLabel` / 工具原名（无原生 summary 档） |
| Codex           | `ThoughtDelta`、`ToolCall` label、`ToolResult`、`Plan`、`ToolOutputDelta`、`TurnDiffUpdated`、`SubagentUpdate`                                                                                                                                                                                | thinking/tool/tool_group/subagent/plan/text_note/status/error                    | thinking 首行 → 最近 ToolLabel（REQ-035 已本地化）              |
| aionrs          | `Thinking`（无 subject/duration）、`ToolCall`（原生 name、无 label/progress）、`ToolResult`                                                                                                                                                                                                   | thinking/tool_call/text_note/status/error                                        | thinking 首行 → 工具原名（不译）                                |
| ACP lane        | `AgentThoughtChunk`→`Thinking`、`AcpToolCall`（title/kind/content/locations）、`Plan`、`Permission`/`Ask`                                                                                                                                                                                     | thinking/acp tool_call/plan/permission/status/error                              | ACP tool `title`（第三方文本不译）或 thinking 首行              |
| Antigravity     | `ToolCall`/`Result`（无 `ThoughtDelta`）                                                                                                                                                                                                                                                      | tool_call/status/error（无 thinking 块）                                         | 最近工具名/display name                                         |

权限决议能力（P5-811 接线、P5-813 复核口径）：Claude 直连（allow/deny + `AskResolved`，retraction=Unknown）、ACP 双 lane（`AcpAgentManager`+`PermissionRouter` 与 `AcpSessionBackend`，allow/deny）与 Antigravity（确认/超时/`deny_all_pending`，allow/deny）**已接线**，经 `translate_event` → `StreamRelay` → tracker `resolve_permission` 生效；Codex 仅 `serverRequest/resolved` → `Unknown`（决议在 `AnswerPermission` 可得，需补 `request_id→decision` 关联，阶段 2）；aionrs 无决议生产者（confirm 仅 `approval_manager`，阶段 2，需对齐 Confirmation `id`/`call_id`）。Codex/aionrs 审批回合在阶段 1 保持 `blocked` 至终态并如实计入 `counts.blocked`，不误标 `done`；`AskResolved` 仅 Claude 直连有生产者。

## 7. 持久化与历史 API

### 7.1 迁移 `046_turn_activity.sql`

```sql
CREATE TABLE IF NOT EXISTS turn_activities (
    conversation_id TEXT NOT NULL,
    turn_id         TEXT NOT NULL,
    assistant_msg_id TEXT,
    schema_version  INTEGER NOT NULL DEFAULT 1,
    status          TEXT NOT NULL,
    started_at_ms   INTEGER NOT NULL,
    ended_at_ms     INTEGER,
    revision        INTEGER NOT NULL DEFAULT 1,
    header_json     TEXT NOT NULL,
    blocks_json     TEXT NOT NULL,
    truncated       INTEGER NOT NULL DEFAULT 0,
    created_at_ms   INTEGER NOT NULL,
    updated_at_ms   INTEGER NOT NULL,
    PRIMARY KEY (conversation_id, turn_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_turn_activities_conv_started
    ON turn_activities (conversation_id, started_at_ms DESC, turn_id DESC);
```

- 仓储 `ITurnActivityRepository`：`upsert`（JOIN conversations 校验 `user_id`，防跨用户）、`get`、`list_page`（`started_at_ms DESC, turn_id DESC`）、`mark_unfinished_interrupted`（启动恢复 running→stopped 并关闭 `ended_at_ms`，与 `startup_recovery.rs` 并列）。
- 历史 API：`GET /api/conversations/:id/turn-activities?limit=20&before_started_at_ms=&before_turn_id=` → `{items, has_more}`；`GET /api/conversations/:id/turn-activities/:turn_id` → 单条快照/resync；owner 校验；旧后端无路由时前端 404 视为无 activity。不内嵌 `list_messages`。
- 保留/清理：随 conversations/messages CASCADE；无额外 TTL（阶段 3 可选同消息策略）。`CREATE TABLE IF NOT EXISTS` 仅新增表，不修改既有表。
- 体积/隐私（常量）：`ACTIVITY_SCHEMA_VERSION=1`；`MAX_HEADER_TITLE_TEXT=200`；`MAX_TEXT_NOTE=512`；`MAX_THINKING_EXCERPT=2048`；`MAX_ERROR_TEXT=1024`；`MAX_DESCRIPTION=256`；单行折叠后截断加 `…`；`MAX_BLOCKS=200`；`MAX_ACTIVITY_JSON_BYTES=256*1024`；超限从最旧非关键细节清空并置 `truncated=true`，不删块本身。**不存**工具入参/输出、文件内容/diff 全文、图片 bytes、思考全文（全文仍在既有消息行）、用户提示/最终回答全文；`detail_ref` 仅存既有消息 id/call_id；日志只记 counts/bytes/truncated/revision，不记 content/summary/path。
- 旧历史：无 activity 行 → 前端不渲染活动头/面板，沿用既有组件；**不回填/不合成**。

## 8. 前端设计（AionUi）

- 文件清单：
  - `packages/desktop/src/common/chat/turnActivity.ts`（新）：DTO 类型 + 纯函数 `isNewerRevision`、`upsertTurnActivity`、`coveredLegacyMessageIds`、`headerView`、`elapsedMs`。
  - `packages/desktop/src/common/adapter/ipcBridge.ts`：`wsEmitter<IResponseMessage>('message.turnActivity')` + 历史 API `getTurnActivities`/`getTurnActivity`。
  - `packages/desktop/src/renderer/pages/conversation/Messages/hooks/useTurnActivities.ts`（新）：首屏与消息分页并发拉取 `limit=20`；订阅 WS 按 `conversation_id` 过滤 + `revision` 合并；乱序/缺口/重连调用单条 GET resync；LRU 20 会话缓存；旧后端无事件保持空 map。
  - `packages/desktop/src/renderer/pages/conversation/utils/turnActivityClock.ts`（新）：`TURN_ACTIVITY_TIMER_THRESHOLD_MS = 5000`、`useTurnElapsed`（1s tick、`document.hidden` 暂停、visible 绝对起点重算）、无 activity 时沿用 `conversationTurnClock.ts`。
  - `TurnActivityHeader.tsx` / `TurnActivityPanel.tsx` / `TurnActivityRow.tsx` / `TurnActivityRowDetail.tsx` + CSS Module（新）。
  - **系统设置项（新）**：`packages/desktop/src/common/config/...` / 设置页（如 settings → system/会话显示）新增「会话展示模式」枚举 `classic | activity`，**默认 `classic`**；AionUi 配置持久化（刷新/重启保留），切换后立即重渲染（无需刷新/重开面板）；读取用统一 hook/`getClientBusinessSetting`（旧值/缺失/非法值回落 `classic`）。内部 kill switch/feature flag（如 `AIONUI_TURN_ACTIVITY`）保留作回退，但不再决定默认展示。
  - `MessageList.tsx`（双分支）：**经典模式（默认）**完全保持现有渲染——不渲染活动头/面板、不隐藏任何旧 `thinking`/`tool_call`/`tool_group`/plan 行；**活动摘要模式**且有 activity 时按 `turn_id` 渲染活动头/面板，并按 `coveredLegacyMessageIds` 隐藏该 turn 被覆盖的旧 `thinking`/`tool_call`/`tool_group`/plan 行（避免双份 UI），最终回答文本与权限交互照常；无 activity 的旧历史在两种模式都原样旧渲染；两种模式共用同一消息与 TurnActivity 数据源（后端照常生成/推送/持久化）。前端**无需处理 `thinking_summary_delta`/`tool_use_summary`/`tool_progress`**（后端不发 `message.turnActivity` 以外的此类信号）；标题 `title_text`/`title_label` 按既有 DTO 渲染。
  - 13 locale `conversation.json` 新增 `conversation.turnActivity.*` 键；`node scripts/check-i18n.js` + 类型生成。
- 交互与无障碍：
  - 默认折叠；头部折叠按钮 `aria-expanded`/`aria-controls`、Enter/Space 可操作、折叠箭头 `aria-hidden`；左侧状态图标；标题按 `headerView`（`title_text` 原样 / `title_label` 经 `formatToolLabel` / 固定词 locale）；运行/阻塞态 ≥5s 显示耗时且不停表，终态始终显示停表时长（含 <5s）。
  - 面板 `role="region"` + `aria-labelledby`，行 `role="list"`/`listitem`；行内详情按 `detail_ref` 懒加载既有消息（复用 `ToolOutputText`/图片/文件/diff/URL 搜索等现有预览组件与 `useLocalFilePreview`，不复制渲染器）。
  - 行追加仅在用户停留底部（<32px）自动跟随，否则显示「新步骤」；用户上滚暂停跟随。
  - 权限阻塞态头部显示 `WaitingApproval`/需要批准，不自动展开；与既有权限卡联动；`blocked` 非终态继续计时（≥5s 才显秒，不显示 0s 停表），显式 allow→done / deny→denied 后恢复。
  - 性能：>50 块 `content-visibility: auto`；>200 行虚拟化或窗口化（不引重依赖）；`React.memo` + 稳定 key=block.id；`header` 不随文本流式 token 重渲染；`prefers-reduced-motion`；单帧快照 ≤64 KiB。
  - 开关/kill switch：后端 feature flag（如 `AIONUI_TURN_ACTIVITY=0/1`）控制 WS/落库/API（用于回退，不是唯一开关）；前端「会话展示模式」设置决定渲染器（**默认经典**）；两种模式均不依赖旧后端事件（无事件/无路由 → 活动摘要模式也走旧渲染 fallback）；kill switch 关闭时无论设置为何均回退经典渲染。

## 9. 影响面与不做项

- 影响：AionCore `aionui-api-types`/`aionui-conversation`/`aionui-session`/`aionui-ai-agent`/`aionui-db`/`aionui-app`（路由与持久化，详见 §10）；AionUi `common/chat`、`ipcBridge`、设置项/配置持久化、`Messages`/`hooks`/utils、13 locale。
- 不做：不迁移/回填旧消息或合成旧 activity；**不替换默认经典展示、经典模式不改动/不隐藏任何既有旧组件**；不改变既有 `message.stream`/`messages` 落库；不存工具入参/输出/思考全文/文件 bytes；不翻译模型文本/ACP title/aionrs raw name；不改 `TurnOutputDelivery`/渠道出站；不新增 `MessageType`；不内嵌 `list_messages`；隐藏 consult 回合不显示（`hidden` 忽略/不持久化）。

## 10. 文件清单（实施草案）

- **AionCore**：`crates/aionui-api-types/src/{turn_activity.rs(新),lib.rs}`；`crates/aionui-conversation/src/{turn_activity.rs(新),stream_relay.rs,stream_persistence.rs|turn_activity_persistence.rs,routes.rs,service.rs,startup_recovery.rs}`；`crates/aionui-db/migrations/046_turn_activity.sql`、`crates/aionui-db/src/repository/{turn_activity.rs(新),sqlite_turn_activity.rs(新)}`；`crates/aionui-session/src/{event.rs,reducer.rs,adapter/claude.rs,backend/claude_conn.rs}`；`crates/aionui-ai-agent/src/{protocol/events/*,session_agent.rs}`；测试 `turn_activity.rs` 单测、`stream_relay` 测试、`aionui-session` fixtures、`aionui-app` e2e。
- **AionUi**：`packages/desktop/src/common/chat/turnActivity.ts(新)`、`common/adapter/ipcBridge.ts`、**设置项/配置持久化（会话展示模式 `classic|activity`，默认 `classic`，立即生效，刷新/重启保留）**、`renderer/pages/conversation/Messages/hooks/useTurnActivities.ts(新)`、`renderer/pages/conversation/utils/turnActivityClock.ts(新)`、`renderer/pages/conversation/Messages/components/TurnActivity{Header,Panel,Row,RowDetail}.tsx(新)+CSS`、`MessageList.tsx`（经典/活动摘要双分支）、13 locale `conversation.json`、`tests/unit/chat/turnActivity*` 等。

## 11. 测试计划

- **Rust**：纯折叠器（header 优先级每一档：thinking 首行→ThinkingParallel→ToolStepLabel/工具原名→ParallelTasks→Plan→Working；完成态/阻塞态、`started_at_ms` 来源、`revision` 单调/幂等、截断 200/200 块/256KiB/`truncated`、并行成组、workflow/subagent/background/plan/permission/ask/error；`ToolUseSummary` 占位档不参与必需路径）；节流假时钟（250ms 合并、结构/终态立即、WS 形状 snake*case 无 null、`message.turnActivity` 名、不影响 `message.stream`）；Claude adapter（仅既有 `thinking_delta`/`TextDelta`/ToolCall/Plan/task*\* 路径；**不要求** `thinking_summary_delta`/`tool_use_summary`/`tool_progress` fixture；可用真实捕获的 `thinking_tokens`/`task_started`/`task_notification` 脱敏 shape 作参考）；不新增 `ThinkingSummary`/`ToolUseSummary`/`ToolProgress` SessionEvent 变体（推迟）；其他后端派生各 1 组；迁移 046/upsert/owner 隔离/CASCADE/分页/startup_recovery/截断/旧库兼容；新 API 200/空/403/404/分页，旧 `list_messages` 不变；回归既有测试。
- **AionUi**：纯函数（`upsertTurnActivity`/revision 丢弃/乱序 resync、`coveredLegacyMessageIds`、`headerView` 文本/键选择与不译模型文本、`elapsedMs`/5s/`document.hidden`、完成态、展示模式枚举默认 `classic`/非法值回落）；**设置与双模式**（默认经典渲染与现状一致、无旧行被隐藏；切活动摘要立即重渲染、显示活动头/面板并隐藏被覆盖旧行；切回经典恢复；刷新/重启保留设置；kill switch 关闭回退经典；无 activity 旧历史在两模式都走旧渲染）；DOM（默认折叠、键盘/aria、行追加自动滚动仅底部、权限阻塞头部提示不自动展开、行详情懒加载/失败重试、旧组件回归）；性能（200 块/256KiB 基准、>50 content-visibility/>200 虚拟化、1000 text delta 期间活动头不重渲染）；13 locale 键齐全与 `check-i18n`。

## 12. 分阶段与回滚

- **阶段 1（协议 + 折叠器 + Claude 基础 + 基础前端 + 双模式设置）**：DTO + 折叠器（`TurnActivityTracker`，标题派生自既有 thinking 首行/工具 label/原名）；`StreamRelay` 旁路 + WS `message.turnActivity`；前端 DTO/reducer/clock/hook/Header/Panel 基础行 + **系统设置「会话展示模式」项与持久化（默认经典）+ `MessageList` 经典（保持现状）/活动摘要（新组件+隐藏旧行）双分支** + 13 locale 基础键 + kill switch 回退；Claude 侧仅用既有事件（**不依赖/不实施三类帧**，抓帧已确认 0 次）；权限阻塞接线 `PermissionResolved（allow/deny）`/`AskResolved` → tracker `resolve_permission`（未决保持 blocked、不误标 done；无生产者后端回落阶段 2）；前端 `blocked` 非终态计时；定向单测/DOM；统一活动头/分步列表在活动摘要模式下验收不受影响。
- **阶段 2（持久化 + 历史 + 全后端 + 高级块）**：迁移 046 + repository + 去抖落库 + startup_recovery；历史 API/分页 + resync/重连；旧历史 fallback 回归；codex/aionrs/ACP/antigravity 映射与降级；并行/工具组/工作流/子代理/后台任务/权限/Ask/计划块；`MessageList` 隐藏与 plan bar 协调；全 13 locale；跨后端集成；MT-128 初版真机。
- **阶段 3（打磨/性能/无障碍/默认值评估）**：虚拟化/大 payload 基准、aria/键盘/动效/主题、标题/行细节对照微调、MT-128 稳定后再评估是否调整默认展示模式（当前默认经典）、文档回写/CHANGELOG、全量门禁/出包、剩余后端补全。
- **回滚策略**：关闭 feature flag（停止 WS、前端不渲染、DB 不写）→ 全量回退旧组件/旧事件；新表/迁移保留不删用户数据；新事件/DTO additive，旧版本忽略未知 WS 事件（实施前确认 `useAcpMessage` default 分支不误触发计时，已用独立事件名规避）。

## 13. 风险、未验证与假设

| 风险/未验证                                                | 说明/控制                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude CLI 三类帧未发出（P5-798 已证实 0 次）              | 阶段 1 不依赖三类帧；不新增 ThinkingSummary 事件/死代码；标题走 thinking 首行/工具 label 派生；`tool_use_summary`/`tool_progress` 解析推迟至原生模型实测后再定（§5）                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 字段漂移/CLI 版本差异                                      | 只消费确认字段；`schema_version`；fixture 按版本命名；未知块/字段跳过不崩溃                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| WS 顺序/丢帧/重连                                          | `revision` 单调、丢旧帧、缺口/重连 resync；完整快照幂等                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| DB 体积/主循环性能                                         | 排除大字段、256KiB 上限/截断、写去抖 500ms、终态 flush、不阻塞主循环                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 与旧 UI 双份/回归                                          | 旧路径不动；按 `coveredLegacyMessageIds` 隐藏旧行；无 activity/关开关走旧渲染；回归测试                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 渠道/团队 consult 回合误显示                               | 旁路不改 `message.stream`/`TurnOutputDelivery`；隐藏回合 `hidden`/不持久化；核对 `send_origin` 过滤点                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| REQ-035 label/progress 漂移/键冲突                         | 复用同一 DTO/格式化函数；新键独立前缀 `conversation.turnActivity.*`；check-i18n                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 时钟/隐藏标签页/休眠偏差                                   | 绝对起点重算、clamp、hidden 暂停；终态用 `ended_at_ms`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 迁移/旧库兼容                                              | `CREATE TABLE IF NOT EXISTS` 仅新增表；缺行返回空；回滚只需关开关；沿用备份策略                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 隐私（思考/描述/路径进入 activity）                        | 仅存截断摘要+`detail_ref`，不存入参/输出/内容；日志不记正文                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 双展示模式/设置项                                          | 默认经典保证现有体验零变化；设置持久化（刷新/重启保留）与非法值回落 `classic`；切换立即重渲染、两模式共用同一数据；活动摘要模式隐藏旧行需回归覆盖；kill switch 仍可强制回退经典；两模式分支差异需 MT-128 覆盖                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 权限阻塞决议接线（P5-811 已接线，P5-813 复核通过）         | 阶段 1：`PermissionResolved（allow/deny）`/`AskResolved` 已接线（`ResolutionDecision` Allow/Deny/Unknown；Claude 直连/ACP 双 lane/antigravity allow/deny；`AskResolved` 仅 Claude；retraction=Unknown；codex=`Unknown`、aionrs 无生产者）→ 未决保持 `blocked` 至终态、不误标 `done`；codex/aionrs 审批回合阶段 1 保持 `blocked`/`counts.blocked`（已列明限制，阶段 2 补 `request_id→decision` 关联与 aionrs 接线）                                                                                                                                                                                                                                                                            |
| 阻塞态计时（blocked 非终态，P5-812 已修，P5-813 复核通过） | 终态仅 `done`/`failed`/`denied`/`stopped`；`blocked` 继续计时并按 ≥5000 ms 显示秒数，禁止「等待批准 0s」停表；终态始终显示停表时长（含 <5s，取整秒）；`isTerminalStatus`/`elapsedMs`/`headerView(status=blocked)` 已实现并补 `status=blocked` DOM/clock 用例                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| P5-807/P5-813 低项（非阻断，阶段 2 待办）                  | ① `resolve_permission` 无 terminal/重复 guard（迟到/重复决议可能改终态块并翻动 counts，重复基本幂等）；② `acp_conn` selected option_id 不在 offered 时默认 Allow（应 Unknown/Deny）；③ aionrs Confirmation 块 id 取 `conf.id`、confirm 用 `call_id`，阶段 2 接线需对齐；④ Claude retraction=Unknown 保持 `blocked` 至终态；⑤ codex/aionrs 审批回合阶段 1 保持 `blocked`/`counts.blocked`（文档限制）；阶段 1 原有低项：M8 错误/停止路径 `close_text_note` 仅 Done 写 description、M9 极端单块 >256KiB 时 `remove(0)` 边界、PlanBar 自持第二份 `useTurnActivities`（双订阅/双 GET）且折叠时计划需展开可见、`describeProgress` 同时有 `phase`/`phases` 时重复一行、11 locale 英文占位待人工校对 |
| 未验证                                                     | P5-798 抓帧在本机中转模型（`ccs-claude-myoa888--deepseek-flash[1m]`）下执行，原生 Anthropic 模型路径是否发 `tool_use_summary`/`tool_progress` 未验证（如需支持原生 summary/tool_progress，需用户在真实 Anthropic 模型环境按同命令复测）；其他后端真实 payload 细节（codex/ACP/aionrs/antigravity）；Desktop 完成态精确分支；`useAcpMessage` 未知事件 default 分支；前端视觉/性能/无障碍未实测；13 locale 译文未产出；迁移 046 未执行（阶段 2）；consult 过滤点未逐文件核对；真实权限回合/MT-128 端到端（Claude 直连/ACP/antigravity；含 ACP manager 生命周期广播集成）未实测；全量门禁/出包未跑                                                                                               |

## 14. 验收标准与关联

- 验收：1) **系统设置「会话展示模式」默认经典**，经典模式与现有展示完全一致（不隐藏旧组件）；切到活动摘要后新 turn 显示统一活动头/分步列表且标题符合优先级、完成态正确，切换立即生效、刷新/重启保留；2) 活动摘要模式展开列表覆盖全部块类型与跨后端派生；3) 旧历史两模式均正确 fallback，kill switch 可回退经典；4) WS 节流/序号/重连/多会话正确；5) 迁移 046/持久化/清理/崩溃恢复正确；6) 隐私无新增泄漏；7) 13 locale/无障碍/性能达标；8) 定向/全量门禁与 MT-128 通过；9) 版本口径「需含 AionCore b3e9eeb5 + AionUi 2de717c76 的新包；fork.44 不含」；10) 权限阻塞闭环：审批到达头部 `WaitingApproval` 且不自动展开，批准后权限块 `done`、头部离开阻塞态，拒绝后 `denied`，未决不因后续输出改判；阻塞期间继续计时且 ≥5s 才显示秒数，不出现「等待批准 0s」停表；11) 计时口径：运行/阻塞态 ≥5000 ms 才显秒，终态（`done`/`failed`/`denied`/`stopped`）始终显示停表总时长（含 <5s，`WorkedFor` 标题时长 / `CompletedSteps` elapsed 与 counts 徽标），只有终态停表。
- **阶段 1 状态（P5-813 复核通过，2026-12-16）**：验收 1–11 的阶段 1 代码/单测/DOM 已满足（MT-128 真机待验证）；阶段 2/3 未实施（迁移 046/历史 API/全后端高级块/性能无障碍/默认值评估见 §12、§15）；REQ-037 保持 open（阶段 1 完成、阶段 2/3 未实施）。
- 关联：`ISSUES.md` REQ-037；`MANUAL-TESTS.md` MT-128；REQ-035（`ToolStepLabel`/`progress` 复用，[tool-step-labels.md](./tool-step-labels.md)）；BUG-152（渠道/通知无关，旁路不改出站）；REQ-034（隐藏 consult 回合不显示）；P5-787/P5-786（Claude Desktop 参考）。

## 15. 阶段 1 实施与复核记录（P5-814 回写，2026-12-16）

### 15.1 提交链

- **AionCore**：`16ae3dc8` + `811fa909`（阶段 1 主体：DTO/tracker/WS `message.turnActivity`/StreamRelay 旁路/frontend 所需信号）→ `d4663d12`（M1 revision 跨 attempt、M2 节流去重、M3 删启发式、M8 tail/空文本、M9 256KiB 渐进清理、M10 标题优先级）→ `b3e9eeb5`（R1 权限决议接线：`ResolutionDecision` + Claude 直连/ACP 双 lane/antigravity 生产者 + translate/StreamRelay/tracker）。
- **AionUi**：`b7c881731`（阶段 1 前端：DTO/纯函数/clock/hook/Header/Panel/Row/RowDetail/View/MessageList 双分支/设置/13 locale）→ `8052c77cb`（P5-805：B1 直播 thinking 与 workflow `tool_group` 隐藏 + M4/M5/M6/M7 + 设置 kill switch）→ `2de717c76`（P5-812：R1 `blocked` 非终态计时/不显示 0s/终态停表）→ 文档 `4719d691e` + `51697c780`（P5-810 权限/计时口径）。

### 15.2 复核链与结论

- **P5-804 只读复核（不通过）**：B1 双份 UI（直播 thinking、workflow `tool_group`）+ M1–M10（报告 doc-center `2026-12-16-req037-stage1-review.md` / b0489c8）。
- **P5-805（AionUi `8052c77cb`）/ P5-806（AionCore `d4663d12`）修复**：B1、M1、M2、M4–M7 等落地。
- **P5-807 复核（通过大部，剩 R1）**：B1、M1、M2、M4、M5、M6、M7、M8、M9、M10 通过；剩 R1 权限决议无流事件 + 前端 `blocked` 当终态显示 0s（报告 `2026-12-16-req037-stage1-fix-review.md` / d410a6f）。
- **P5-810 文档修订（AionUi `4719d691e`/`51697c780`）**：写入权限接线口径、`blocked` 非终态计时与终态停表规则、复核链与低项。
- **P5-811（AionCore `b3e9eeb5`）**：后端 R1 权限/Ask 决议接线（15 文件 +602/−22）；**P5-812（AionUi `2de717c76`）**：前端 R1 `blocked` 计时与非终态/终态停表（5 文件 +315/−9）。
- **P5-813 只读复核（通过，无阻断）**：结论见 `%TEMP%\verify-req037-s1-r1\report.md` 与 doc-center `2026-12-16-req037-stage1-r1-review.md`（fb0f6da）；确认后端 Allow/Deny 决议可达且不泄漏 `message.stream`/不落库、Unknown 保持 blocked 不误标；前端 blocked 非终态计时/无 0s/终态停表与文档 §4 一致。自跑：AionCore ai-agent 1140、session 663、conversation 589+集成、api-types 548+18+6、common 126+20 全过，clippy 五 crate `--all-targets --all-features -- -D warnings` exit 0，fmt exit 0；AionUi vitest 11 文件 111 passed、tsc `--noEmit` exit 0、check-i18n pass、oxfmt pass。
- **阶段 1 结论**：阶段 1 可交付验证包/进入阶段 2；MT-128 真机待验证；REQ-037 保持 open（阶段 1 完成、阶段 2/3 未实施，不标 verified）。

### 15.3 低项与未验证

- **P5-813 低项（进入阶段 2 待办）**：① `resolve_permission` 无 terminal/重复 guard（迟到/重复决议可能改终态块/翻动 counts，重复基本幂等）；② `acp_conn` selected option_id 不在 offered 时默认 Allow（应 Unknown/Deny）；③ aionrs Confirmation 块 id 与 confirm `call_id` 对齐；④ Claude retraction Unknown 保持 blocked 至终态（设计口径）；⑤ codex/aionrs 审批回合阶段 1 保持 blocked/counts.blocked（文档列明限制）。
- **保留的阶段 1 低项**：11 locale 英文占位（待人工校对）；PlanBar 双订阅/折叠时计划需展开可见；`describeProgress` `phase`/`phases` 重复行；M8 错误/停止路径 `text_note.description` 不写入；M9 极端单块 >256KiB 截断边界。
- **未验证**：真实权限回合端到端（Claude 直连/ACP/antigravity 审批/拒绝/超时）与 MT-128 真机；ACP manager `confirm` 在完整生命周期中的广播投递集成；全量门禁/出包；阶段 2 迁移 046/历史 API/resync/持久化。

### 15.4 阶段 2 / 阶段 3 范围

- **阶段 2（未实施）**：迁移 `046_turn_activity.sql` + repository + 去抖落库（500ms、终态同步、启动恢复 running→stopped）；历史 API 分页/单条快照/resync/重连；旧历史 fallback 回归；codex（`request_id→decision` 关联）与 aionrs（Confirmation 对齐/决议生产者）接线与全后端映射/降级；并行/工具组/工作流/子代理/后台任务/权限/Ask/计划块完善；`MessageList` 隐藏与 plan bar 协调；P5-813 低项修复（resolve guard、acp_conn 默认 Unknown/Deny 等）；全 13 locale 校对；跨后端集成与 MT-128 初版真机。
- **阶段 3（未实施）**：虚拟化/大 payload 性能基准、无障碍/键盘/动效/主题打磨、标题/行细节对照微调、MT-128 稳定后评估默认展示模式（当前默认经典）、全量门禁/出包、剩余后端与文档/CHANGELOG 收尾。
