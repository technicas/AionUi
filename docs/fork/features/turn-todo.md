# 会话运行任务清单卡（REQ-043）

关联：REQ-043（见 [ISSUES.md](../ISSUES.md#req-043)）、REQ-037（Turn Activity）、REQ-039（AI 对话折叠）、BUG-097（外部 CLI/ACP todo→Plan）。**状态：fixed（aionrs `v0.2.20` `ceef3c3`（`13d84b4` TodoWrite）+ AionCore `59659bb5`/`258515cb` + AionUi `4516bd597`；`2.2.2-fork.59` 起包含，fork.58 及更早不含；真机 MT-157 pending）**。

## 1. 触发与默认行为

- 仅内置 aionrs 后端：模型在回合中调用内置工具 `TodoWrite` 提交整份任务清单快照。
- 输入：`todos` 数组，每项 `content`、`status`（6 态 `pending` / `in_progress` / `completed` / `failed` / `cancelled` / `skipped`）、可选 `active_text`、`priority`。
- AionUi 在该回合用户消息之后、活动摘要/工具步骤之前渲染一张清单卡（`turn_todo`）：
  - 运行中默认展开；回合结束后 `total ≤ 4` 保持展开、`total > 4` 默认折叠为一行摘要（标题 + `d/t` + 失败数 + 进度线 + 复制 + 展开箭头）；手动切换在同一会话内记忆，刷新后恢复默认。
  - 活动摘要模式与经典模式展示同一张卡、同一位置；活动摘要展开列表不再含 `task_plan` 行，「N 个步骤」chip 仍只数工具调用。
  - 团队会话中 Leader/成员页签各自显示本会话回合的清单卡，不跨成员聚合；团队时间线中 `turn_todo` 与 `turn_activity` 成组移动。
  - `entries` 为空或无 plan 时整卡不渲染。
  - 镜像条（发送框上方 `conversation-plan-bar`）：仅当前运行回合且主卡不在视口内时出现，与主卡共享展开状态；无 IO 环境兜底显示镜像。

## 2. 配置

无新增设置项、环境变量或功能开关；aionrs 内置工具默认可用（`ToolPolicy` 未禁用的场景）。

## 3. 代码地图

| 层                | 位置                                                                                                                                     | 说明                                                                                                                                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aionrs            | `crates/aion-tools/src/todo_write.rs`（`v0.2.20`）                                                                                       | `TodoWriteTool` 内置工具（名字 `TodoWrite`，参数校验与 6 态计数、测试 `todo_write_test.rs`）；`aion-agent/src/bootstrap.rs` 注册                                                                                     |
| AionCore 事件     | `crates/aionui-session/src/event.rs`（`59659bb5`）                                                                                       | `PlanEntry` 新增 `active_text`/`id`；`PlanStatus` 扩展 `Failed`/`Cancelled`/`Skipped`（旧 3 态 JSON 仍可反序列化）；`claude.rs` 映射 `activeForm`→`active_text`；`acp_conn.rs`/`codex_conn.rs` 适配                  |
| AionCore 映射     | `crates/aionui-ai-agent/src/capability/backend_output_sink.rs`、`session_agent.rs`（`59659bb5`）                                         | 识别 aionrs `TodoWrite` 调用 → 发射 `Plan` 事件快照（日志 `Emitting aionrs TodoWrite as plan snapshot`）；抑制成对 `tool_result`（`Suppressing aionrs TodoWrite tool_result after plan snapshot`），不生成普通工具卡 |
| AionCore 活动摘要 | `crates/aionui-conversation/src/turn_activity.rs`（`59659bb5`）                                                                          | plan 块描述为 `{completed}/{total}`                                                                                                                                                                                  |
| AionCore 依赖     | `Cargo.toml`/`Cargo.lock`（`258515cb`）                                                                                                  | 6 个 aionrs 依赖升至 `v0.2.20`（`ceef3c3`）                                                                                                                                                                          |
| AionUi 纯函数     | `packages/desktop/src/common/chat/todo.ts`（`4516bd597`）                                                                                | `normalizeTodoStatus`（6 态 + 未知回落 pending）、`normalizeTodoEntries`、`summarizeTodo`、`todoTone`、`todoToMarkdown`、`defaultTodoExpanded`、`planKey`                                                            |
| AionUi 组件       | `packages/desktop/src/renderer/pages/conversation/Messages/components/TurnTodo/TurnTodoView.tsx`、`TurnTodo.module.css`、`todoStores.ts` | card/bar 两变体同组件；6 态形状 + 标签 + sr-only；进度线、失败徽标、「正在做：」、复制（1.6s 反馈）；手动展开记忆与可见性 store；契约主题 token、RTL、窄容器、reduced-motion                                         |
| AionUi 注入       | `MessageList.tsx`、`TurnActivityPanel.tsx`、`ConversationPlanBar.tsx`、`teamTimelineGrouping.ts`                                         | 按 turn 注入 `turn_todo` 并锚定回合首块；活动摘要过滤 `task_plan`；镜像 bar 改 `TurnTodoView` 并按主卡可见性互斥；团队分组把 `turn_todo` 与 `turn_activity` 视为同类                                                 |
| i18n              | `packages/desktop/src/renderer/services/i18n/locales/*/conversation.json`（13 locale）                                                   | `conversation.todo.*` 12 键（title/expand/collapse/copy/now/progressLabel/status.{pending,inProgress,completed,failed,cancelled,skipped}）                                                                           |

## 4. 已知限制

- 未真机验证（MT-157 pending）：真机 Electron 的滚动锚定、IntersectionObserver 主卡可见性、`-webkit-line-clamp`、RTL 混排、13 locale 文案母语审校、对比度工具测量、e2e 运行、性能。
- 仅内置 aionrs 产生 `TodoWrite`；外部 CLI/ACP 的 todo→Plan（BUG-097）走既有链路，不在本卡覆盖范围。
- 未做 `planBar.title/expand/collapse` 旧 i18n 键清理（保留兼容）。
- `planKey` 优先 `turn_id`，缺省 `msg:{planId}`；同一 turn 取最新 plan 快照。
- 复发/回归判据：内置 aionrs 回合调用 `TodoWrite` 后不出现清单卡或生成普通工具卡；日志出现 `Emitting aionrs TodoWrite as plan snapshot` 但前端无 `turn_todo`；活动摘要中出现「计划」`task_plan` 行。
