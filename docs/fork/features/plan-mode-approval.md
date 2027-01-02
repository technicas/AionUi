# 内置 aionrs Plan Mode 审批闭环（REQ-048）

关联：REQ-048（见 [ISSUES.md](../ISSUES.md#req-048)）、REQ-043、REQ-045、MT-162。**状态：partial（aionrs `v0.2.23` `6b28450`（含 `4256dba` 阶段 A）+ AionCore `fcb608c3`/`bbaa1916`（阶段 B）+ AionUi `40060d145`（阶段 C）；`2.2.2-fork.62` 起包含，`2.2.2-fork.61` 及更早不含；待真机 MT-162）**。

## 1. 触发与默认行为

- 内置 aionrs 会话中，Plan Mode 由 `EnterPlanMode`/`ExitPlanMode` 切换（只读过滤与恢复逻辑不变）。
- **ExitPlanMode 呈交审批**：参数新增 `plan`（Markdown 正文，≤100,000 字符）与 `plan_path`（计划目录内文件；回退读取 `plan_file_path(session_id)`）；由引擎/编排层在审批检查前拦截，经 `aion-protocol` 的 `PlanApprovalManager`（oneshot）+ `ProtocolEvent::PlanSubmitted` 阻塞等待宿主决策：
  - Approved → `ToolResult` + `ContextModifier::Exit{plan_content}` 退出 Plan Mode 并恢复工具；
  - Rejected（`feedback` 可选，≤2,000 字符）→ `is_error=false` 结构化 JSON + 留在 Plan Mode 继续规划；
  - Cancelled/掉线 → 结构化 cancelled 或 `ExecutionControl::Quit`；
  - `auto_approve`/Yolo 不自动通过；aionrs 成功提交时抑制 `ExitPlanMode` 普通工具行（错误行保留）；宿主侧另有二次抑制（`2.2.2-fork.88` 起，见 §4）。
- **AionCore**：`Confirmation.plan { plan, plan_path? }`（`id==call_id==request_id` 供 `/confirmations` 恢复）；新 `AgentStreamEvent::PlanApproval` 与内部 `PlanApprovalResolved`；`AionrsAgentManager::answer_plan_approval`；新路由 `POST /api/conversations/{id}/plan-approvals/{requestId}/decision`（body `{approved, feedback?}`；`approved=true` 且带 `feedback` → 400，`feedback` > 2,000 字符 → 400）；`request_stop` 对 pending 计划 `cancel_all` + `Unknown`；IM 渠道会话 deny `EnterPlanMode`/`ExitPlanMode`；`stream_relay`/`background_stream`/`message_service`/`turn_activity` 接入。
- **AionUi**：`MessagePlanApproval` 卡（`MarkdownView` 渲染计划正文，`allowHtml` 关闭；`plan_path` 小字；长计划 >16 行或 >1,200 字符默认折叠可展开；批准/拒绝两步 + 可选反馈 ≤2,000 字符；submitting 防重复、失败错误重试、成功状态播报、a11y）；WS `plan_approval` 类型；`/confirmations` 恢复（`confirmation.plan` 优先重建卡）；侧栏等待态；活动摘要 permission 块匹配；等待浏览器通知；13 locale 9 键；前端批准时不发送 `feedback`。
- `2.2.2-fork.62` 起包含；`2.2.2-fork.61` 及更早不含。

## 2. 配置

无新增设置项/env；`plan_directory` 沿用 aionrs `[plan] plan_directory`（默认 `.aionrs/plans`），**须位于 workspace 内**；渠道会话按 `source` deny `EnterPlanMode`/`ExitPlanMode`。

## 3. 代码地图

| 层               | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                      | 说明                                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| aionrs 协议/引擎 | `crates/aion-protocol/src/plan_approval.rs`、`crates/aion-agent/src/plan/{approval.rs,tools.rs}`、`orchestration.rs`、`engine.rs`（`v0.2.23`，阶段 A `4256dba`）                                                                                                                                                                                                                                                                          | `PlanApprovalManager`、`ProtocolEvent::PlanSubmitted`、`DecidePlan`、拦截/`ContextModifier`、`MAX_PLAN_CHARS=100_000`、`MAX_PLAN_FEEDBACK_CHARS=2_000` |
| AionCore         | `capability/backend_protocol_sink.rs`（+161）、`capability/backend_output_sink.rs`（`9d58e202`，ExitPlanMode 二次抑制）、`manager/aionrs/agent.rs`、`manager/aionrs/embedded_tool_policy.rs`、`aionui-api-types/src/confirmation.rs`、`aionui-common/src/types.rs`、`aionui-conversation/src/{routes.rs,service.rs,background_stream.rs}`、`aionui-channel/src/message_service.rs`（`bbaa1916`）；`Cargo.toml`/`Cargo.lock`（`fcb608c3`） | `Confirmation.plan`、`PlanApproval`/`PlanApprovalResolved`、decision 路由、`approve+feedback→400`、渠道 deny、恢复                                     |
| AionUi           | `Messages/MessagePlanApproval.tsx`/`.module.css`、`common/chat/chatLib.ts`、`common/adapter/ipcBridge.ts`、`MessageList.tsx`、`usePendingConfirmationsRecovery.ts`、`useConversationListSync.ts`、`TurnActivity/TurnActivityRowDetail.tsx`、`browserNotificationCore.ts`、13 locale `messages.json`（`40060d145`）                                                                                                                        | 审批卡、恢复、等待态、活动块、通知、9 i18n 键、单测                                                                                                    |

## 4. 已知限制

- 拒绝反馈可选（非必填）；拒绝后留在 Plan Mode（不退出、不恢复写工具）。
- 已答计划审批不持久化（卡不落库；仅 `tool_result`/审批结果进 history；重启/刷新后待决计划依赖 `/confirmations` 恢复）。
- 不发 `PlanModeEntered` 事件（进入 Plan Mode 无专门 UI 提示）。
- `plan_directory` 须在 workspace 内；`plan_path` 越界被拒。
- 终端 CLI 无宿主 `PlanApprovalManager` 时保留旧立即退出行为。
- 渠道会话 deny `EnterPlanMode`/`ExitPlanMode`（无审批卡避免挂起）；团队会话按普通成员会话展示。
- 前端长计划折叠（阈值 16 行 / 1,200 字符）；`approved=true` 带 `feedback` 返回 400（前端批准时不发 feedback）。
- 宿主侧二次抑制已做（原「未做 `ExitPlanMode` 普通工具行二次抑制」限制已解除；`2.2.2-fork.88` 起，AionCore `9d58e202`，`capability/backend_output_sink.rs`）：`ExitPlanMode` 的普通 `emit_tool_call` 先暂存；`emit_tool_result` 为成功（`is_error=false`）则丢弃暂存 call 且不发 result，为错误（`is_error=true`，含无效 plan、不在 Plan Mode）则先补发暂存 call 再发 result——错误行保留。aionrs 仍为主抑制（成功提交不发普通工具帧；无效调用仍为普通错误行）。
- 未全部真机：MT-162（`2.2.2-fork.62` 起可验；partial：步骤 1/2/3/4/5 通过、6 部分通过、7/8/9/10 待验，见 MANUAL-TESTS）；13 locale 母语审校/RTL/长计划渲染未目测。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-162（`2.2.2-fork.62` 起可验；partial）。
