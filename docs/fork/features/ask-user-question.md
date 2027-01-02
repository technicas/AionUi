# 内置 aionrs 结构化问答（REQ-045）

关联：REQ-045（见 [ISSUES.md](../ISSUES.md#req-045)）、REQ-043、REQ-048、MT-160。**状态：partial（aionrs `v0.2.22` `80f49c2`（阶段 A `5d5cc11`）+ AionCore `ce08f0b6`/`1f41ae37` 阶段 B + AionUi `5fda21b5f` 阶段 C；`2.2.2-fork.61` 起包含，`2.2.2-fork.60` 及更早不含；待真机 MT-160）**。

## 1. 触发与默认行为

- 内置 aionrs 会话中模型可调用 `AskUserQuestion`：`questions` 1–4 题；每题 `question`（≤500）、可选 `header`（≤24）、`options`（0=自由文本，或 2–6 项 `{label,description}`；1 项拒绝；重复 label 或 `Other` 拒绝）、`multiSelect`；Other 由前端追加 label。
- aionrs 引擎在审批前拦截：先登记 pending 再 emit `ProtocolEvent::AskUserQuestion { msg_id, call_id, questions }` 并 await `QuestionManager`；答案 JSON 作为 `tool_result` 回传（不产生普通 tool_call/tool_result 卡，不进审批/`auto_approve`）：Answered `{"answers":[...]}`、Declined `{"declined":true,"reason":"user_declined"}`、Cancelled `{"declined":true,"reason":"cancelled"}`，均 `is_error=false`（不触工具失败熔断）；通道断开 → Quit；future 被 drop 时 RAII `drop_pending`；非法输入返回 `is_error=true` tool_result 不发事件。
- AionCore `BackendProtocolSink` 收到 `ProtocolEvent::AskUserQuestion`（`backend_protocol_sink.rs:155-173`）：构造恢复用 `Confirmation`（`id==call_id`、`title`/`action`=`AskUserQuestion`、`command_type`=`info`、`questions` 原样、第一题 label 扁平 `options` 兜底旧客户端、`description` 截断 200，`:38-75`），按 `call_id` 去重写入 `confirmations` 并转发 `AgentStreamEvent::Ask{session_id, request_id=call_id, questions}`（日志 `BackendProtocolSink: emitted AgentStreamEvent::Ask for AskUserQuestion`）；不发 ACP 权限事件。
- 回答：AionUi `/asks/{id}/answer` → AionCore `AgentInstance::answer_ask`（`agent_task.rs:369-383`）→ `AionrsAgentManager::answer_ask`（`manager/aionrs/agent.rs:759-805`）→ `QuestionManager`；成功移除 confirmation 并广播 `AskResolved`（Allow；`answers=None`=放弃→Deny；日志 `Aionrs ask answer delivered`）；无 pending → 错误 `no pending ask for request_id '<id>'` 且不发射 `AskResolved`；停止/取消时 pending ask 收集 id → `cancel_all()` + `AskResolved(Unknown)`（`:383-412`）。
- 渠道会话：`source` 非空且不是 `aionui`（大小写不敏感）时 `ToolPolicy::deny(["Skill","AskUserQuestion"])`；未设置/空/`aionui` → 仅 deny `Skill`；`ask_tool_enabled()` 暴露策略结果（`embedded_tool_policy.rs:22-31`、`agent.rs:265`）。
- `2.2.2-fork.61` 起包含；`2.2.2-fork.60` 及更早不含。

## 2. 配置

- 无新增设置项、环境变量或开关；内置 aionrs 工具自动可用（`source=aionui` 会话）。
- 渠道禁用按会话行 `source` 自动生效，无配置开关；子代理不注册。

## 3. 代码地图

| 层                | 位置                                                                                                                                                                                                                | 说明                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aionrs 协议/工具  | `crates/aion-protocol/src/ask.rs`、`crates/aion-tools/src/ask_user_question.rs`、`aion-agent` 编排拦截、`aion-cli` json-stream（v0.2.22 `80f49c2`，阶段 A `5d5cc11`）                                               | `QuestionManager`/`ProtocolEvent::AskUserQuestion`/`ProtocolCommand::AnswerQuestion`；schema 校验；审批前拦截；答案 JSON 回传；history 仍写 tool_result           |
| AionCore 协议接线 | `crates/aionui-ai-agent/src/capability/backend_protocol_sink.rs:38-75,155-173`、`capability/backend_output_sink.rs`、`agent_task.rs:369-383`（`ce08f0b6`/`1f41ae37`）                                               | `Ask` 帧 + 恢复 `Confirmation`；`AgentInstance::answer_ask` 委派 Aionrs；AskUserQuestion tool_call/result 抑制                                                    |
| AionCore Agent    | `crates/aionui-ai-agent/src/manager/aionrs/agent.rs:125-127,265,275-279,383-412,759-805`                                                                                                                            | `QuestionManager` 注入；`answer_ask`；`AskResolved`（Allow/Deny/Unknown）；stop `cancel_all`                                                                      |
| AionCore 渠道策略 | `crates/aionui-ai-agent/src/manager/aionrs/embedded_tool_policy.rs:22-31`、`factory/context.rs`                                                                                                                     | 非 `aionui` source deny `Skill`+`AskUserQuestion`；会话行 `source` 传入工厂上下文                                                                                 |
| AionUi 前端       | `packages/desktop/src/renderer/pages/conversation/Messages/MessageQuestion.tsx`、`MessageQuestion.module.css`（`5fda21b5f`）                                                                                        | G1 多选 Other/Input、G2 空 options 自由文本、G3 submitting 防重复与错误重试、G6 a11y（role=group/aria-labelledby/aria-label/role=alert）、G9 逻辑属性与语义 token |
| i18n              | 13 locale `messages.json` + `i18n-keys.d.ts`                                                                                                                                                                        | 既有 `messages.ask*` 键 + 新增 `messages.askSubmitting`/`askSubmitError`/`askRetry`                                                                               |
| 测试              | aionrs `aion-protocol`/`aion-tools`/`aion-agent`/`aion-cli` 单测；AionCore `agent_test.rs`（+190）、`embedded_tool_policy.rs`、`agent_task.rs`；AionUi `tests/unit/renderer/messageQuestion.dom.test.tsx`（391 行） | 覆盖回答/放弃/取消/停止/恢复/渠道策略/前端交互与 13 locale 抽样                                                                                                   |

## 4. 已知限制

- **渠道 Deny 边界**：判定依赖会话行 `source`；`slack`/`discord` 等渠道若入库 `source=aionui` 不命中渠道 Deny（仅非 `aionui` source，如 lark/weixin/telegram/dingtalk 命中）；真实渠道覆盖未逐一验证。
- 子代理（spawner）不注册 `AskUserQuestion`。
- 无自动超时（一期拍板）：用户不答会挂起，只能放弃/停止/取消。
- 问答卡不持久化：答案作为 `tool_result` 进 session history，对话卡本身不保留（同 Claude 行为）。
- 团队会话按普通成员会话展示（不作 Lead 冒泡）。
- G4（跨端 `confirmation.remove` 状态同步）与 G7（活动摘要呈现真机）未做；13 locale 仅自动校验键集合与非空、未母语审校；窄屏 360px / fa-IR RTL 未真机走查。
- 未全部真机（MT-160 为 partial：步骤 1/2/3/4/5/6/9 通过、7 部分通过；8/10 及主题 locale a11y 等未验，见 MANUAL-TESTS）；Claude 直连 Ask 卡未真机回归；未做真实模型联调。
- 复发/回归判据：`aionui` 会话看不到 `AskUserQuestion` 或调用即挂起；`aioncore.log` 无 `emitted AgentStreamEvent::Ask for AskUserQuestion`；作答后无 `AskResolved`/`Aionrs ask answer delivered`；停止后仍卡在提问；Ask 产生普通工具步骤卡或活动摘要工具行；渠道会话（lark/weixin/telegram/dingtalk）出现 `AskUserQuestion` 并挂起。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-160（`2.2.2-fork.61` 起可验；partial）。
