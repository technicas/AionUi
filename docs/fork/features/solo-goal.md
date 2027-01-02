# Solo 会话显式 Goal（REQ-055 Phase 2 2A）

关联：REQ-055（见 [ISSUES.md](../ISSUES.md#req-055)）、[team-autonomy.md](./team-autonomy.md)（Phase 1 团队自动续跑）、MT-201、BUG-190、P5-1174/1176/1215/1218、P5-1189（前端 2A-2）。**状态：fixed（待验证；AionCore `f4b1e3c9` + `2e8e85a7`，AionUi `27dbc319d` + `20f2f2bb9`，已 push（AionCore `945ecda1..a4d75f73`、AionUi `8a73de99f..5760a6314`）；`2.2.2-fork.71` 起包含，fork.70 及更早不含；未真机，MT-201 pending）**。设计：P5-1176 后端 doc-center `01-oa-dev/reports/2026-12-23-p1176-req055-phase2-solo-goal-design.md`（`de4c000`）；P5-1215 UI `2026-12-23-p1215-solo-goal-ui-design.md`（`0b5edfb`）；P5-1174 预研 `2026-12-23-p1174-req055-phase2-preresearch.md`（`1ab4451`）；跨仓契约复核 P5-1218 报告 `%TEMP%\p1218\report.md`（一致、0 阻断、4 非阻断观察）。

## 1. 触发与默认行为

- **范围**：solo 普通会话（非 team-owned、非渠道、非已归档/已弃用 runtime）的会话级显式 Goal；团队会话/渠道会话/归档会话调用 Goal API 返回 `GOAL_UNSUPPORTED_CONVERSATION`（409）。
- **创建/编辑**：`PUT /api/conversations/{id}/goal`（text 必填、可附 done_criteria）创建或替换 Goal，开启新预算 epoch（`epoch+1`，清 turns/wall_clock/no_progress/fingerprint/pause/stop/completed）；仅创建新 Goal 时才允许对 completed 重新 PUT（覆盖为新 epoch）。
- **自动续跑**：Goal `active` 时看门狗（默认 tick 30s，最小续跑间隔 30s）在会话空闲时自动排 `SendOrigin::AutoContinue` 回合（wire `auto_continue`），并注入续跑提示（Goal 文本 + 可选 done criteria + 完成标记说明）。会话忙（active turn / running / live background / pending confirmation / internal busy）时暂缓（`goal auto-continue deferred: conversation busy`），不消耗计数。
- **预算（2A 固定，未开放配置）**：50 轮 / 4 小时 / 连续无进展 3 次（`TeamAutonomyBudget` 默认 50/4/3，`state::goal_budget()` 固定）；任一触发即 `stopped`（`max_turns` / `max_wall_clock` / `no_progress`）并清 `pending_auto_turn_id`。
- **停止 / 暂停**：`POST /goal/stop` → `paused`（`pause_reason=user_stop`，保留计数）；会话回合被用户取消 → `paused`（`pause_reason=user_cancel`）；`POST /goal/resume`（paused/stopped）或普通用户消息 → 清 pause/stop 并开新 epoch（completed 不被用户消息重置，需重新 PUT 或删除）。
- **完成**：自动续跑回合终态且最后一条非空 assistant 文本行严格等于完成标记 → `completed`（`last_stop_reason=goal_complete`、`completed_at` 记录）；`goal_complete` 正常停止。
- **错误终态**：自动续跑回合失败 → `stopped`（`error_terminal`）。
- **删除**：`DELETE /goal` 删除行（返回 `{deleted}`）；无 Goal 时返回 `deleted:false`。
- **idle 清理保护**：`GoalIdleCleanupCoordinator`（`aionui-app/src/commands/cmd_server.rs:654-673`）把 active Goal 会话排除出 idle cleanup。
- **重启恢复**：启动时 `recover_goals_after_restart` 依据 `pending_auto_turn_id`/`last_terminal_turn_id` 与最新 assistant 文本评估完成/无进展/墙钟到期并落盘（`goal/mod.rs:630-686`）。

## 2. API、WS 事件、错误码

- **HTTP（`crates/aionui-conversation/src/routes.rs:182-186,499-570`）**：
  - `GET /api/conversations/{id}/goal` → `ConversationGoalStateResponse{conversation_id, goal: ConversationGoalDto|null}`
  - `PUT /api/conversations/{id}/goal`（body `{text, done_criteria?}`）→ 同上；畸形 body（缺字段/类型错/非法 JSON）→ **400 `GOAL_INVALID_INPUT`**，固定文案：`JsonRejection::JsonDataError` → `Invalid Goal request body: missing required fields or wrong field types`；`JsonRejection::JsonSyntaxError` → `Invalid Goal request body: malformed JSON`（不转发 axum/serde `body_text()`——实测类型错会回显标量请求值，如 integer `123`）；缺 `Content-Type` → 415 `UNSUPPORTED_MEDIA_TYPE`、体超限 → 413 `PAYLOAD_TOO_LARGE` 仍走通用 `ApiError` 映射（helper `goal_put_json_rejection` `routes.rs:508-528`；`put_goal` `routes.rs:530-543`，`:536` `body.map_err(goal_put_json_rejection)`；P5-1810，`2.2.2-fork.86` 起包含，AionCore `ebeb5ba3`）
  - `DELETE /api/conversations/{id}/goal` → `{deleted: bool}`
  - `POST /api/conversations/{id}/goal/stop` → state response
  - `POST /api/conversations/{id}/goal/resume` → state response
  - 统一包装 `ApiResponse{success, data}`；错误体 `ErrorResponse{success:false, error, code}`。
- **DTO（`crates/aionui-api-types/src/conversation_goal.rs:50-72`）**：`conversation_id, text, done_criteria?, status, pause_reason?, last_stop_reason?, turns_used, wall_clock_started_at?, no_progress_count, last_continue_at?, budget{max_turns,max_wall_clock_hours,max_no_progress}, epoch, created_at, updated_at, completed_at?`（snake_case；可选字段 None 省略）。
- **错误码（`conversation_goal.rs:7-10`；`routes.rs:121-144`）**：`GOAL_UNSUPPORTED_CONVERSATION` 409、`GOAL_NOT_FOUND` 404、`GOAL_INVALID_STATE` 409、`GOAL_INVALID_INPUT` 400（业务校验 + `PUT` 畸形 body 显式映射，见上）。
- **输入限制**：`text` trim 后非空且 `chars().count() ≤ 2000`；`done_criteria` trim 后空视为 None，否则 `chars().count() ≤ 1000`（`goal/mod.rs:45-46,295-315`）。
- **WS 事件（`conversation_goal.rs:13-15,97-135`；`goal/mod.rs:168-223`）**：
  - `goal.stateChanged`：`{user_id, conversation_id, goal: DTO|null}`（删除时 `goal:null`）
  - `goal.continued`：`{user_id, conversation_id, epoch, turn_id?(None 时字段省略), turns_used, max_turns, origin:"auto_continue", continued_at}`
  - `goal.stopped`：`{user_id, conversation_id, epoch, reason, turns_used, max_turns, stopped_at}`
  - `epoch`（`#[serde(default)] pub epoch: u64`，`conversation_goal.rs:110-111,129-130`）：预算世代，与 `ConversationGoalDto.epoch` 一致，始终序列化；广播时取行值（`broadcast_goal_continued` `goal/mod.rs:179-201` 取 `scheduled.epoch`，排程调用点 `goal/mod.rs:899`；`broadcast_goal_stopped` `goal/mod.rs:203-223` 取 `row.epoch`，调用点 `:266/:366/:485`）；旧帧无该字段反序列化为 `0`=未知；`goal.stateChanged` 不变（`goal: DTO` 已含 `epoch`）。P5-1810（`2.2.2-fork.86` 起包含，AionCore `ebeb5ba3`）。
  - 广播按 payload `user_id` 定向（`aionui-realtime/src/manager.rs:452-466`），仅该用户连接收到。

## 3. 状态机（`crates/aionui-conversation/src/goal/state.rs`）

- 状态：`active` / `paused` / `completed` / `stopped`。
- 停止/暂停原因值沿用 `AutonomyStopReason`（snake_case）：`goal_complete`、`max_turns`、`max_wall_clock`、`no_progress`、`error_terminal`、`user_stop`、`user_cancel`、`long_running_declined`（Goal 实际使用前 7 个值中的适用项；`long_running_declined` 仅团队）。
- 转移：`apply_put`（新 epoch/active）→ `apply_pause`（stop/cancel：paused，保留计数）→ `apply_resume`（paused/stopped→active 新 epoch）；`apply_schedule`（turns+1、首轮锚 `wall_clock_started_at`、记录 fingerprint）；`apply_progress`（同指纹 no_progress+1，变指纹归 0）；`apply_completed`（completed + completed_at + last_stop_reason=goal_complete）；`apply_stopped`（stopped + reason）；`apply_user_message`（非 completed：active 新 epoch 清 pause/stop）。
- 事件发射顺序（后端事实，P5-1218）：终态停止 `goal.stopped` → `goal.stateChanged`；stop/cancel 同样 `goal.stopped` → `goal.stateChanged`；排程先 `goal.stateChanged`（turns_used 已 +1）→ `goal.continued`；PUT/resume/用户消息仅 `goal.stateChanged`；DELETE 仅 `goal.stateChanged(goal:null)`。

## 4. 完成标记

- 后端常量 `GOAL_COMPLETE_MARKER = "<!-- AIONUI_GOAL_COMPLETE -->"`（`goal/prompt.rs:5`）；续跑提示要求模型仅在目标与 done criteria 全部满足时把该标记放在最终消息最后一行。
- 匹配规则 `has_goal_complete_marker`（`prompt.rs:43-47`）：取消息 content 文本最后一个非空行，trim 后与常量**精确相等**（大小写敏感、非子串）。
- 前端不解析该标记；仅按 `status === 'completed'` / `last_stop_reason === 'goal_complete'` 展示完成态。

## 5. 前端（AionUi，`27dbc319d` + `20f2f2bb9`）

- 类型/契约：`packages/desktop/src/common/types/conversation/goalTypes.ts`（DTO/事件 payload/4 错误码/3 事件名/DEFAULT_GOAL_BUDGET 50-4-3）；`common/adapter/ipcBridge.ts:639-664`（`conversationGoal` 5 端点 + 3 `wsEmitter`）；`common/utils/autonomyTime.ts`。
- 状态与事件：`pages/conversation/goal/useConversationGoal.ts` — 初次 GET（失败静默，不占位；`GOAL_UNSUPPORTED_CONVERSATION` 隐藏）；`goal.stateChanged` 覆盖 DTO 并清 stopped 兜底定时器；`goal.continued` 单调 `max(turns_used)`；`goal.stopped` 启动 1500ms 兜底 GET（仅当仍 active/paused 或无 error/无 goal）；`realtime.reconnected` 重拉；变更单飞（in-flight 守卫）+ 错误码映射；`window.focus` 重试一次。
- 视图派生：`conversationGoalView.ts` — UI 态 `loading/error/empty/collapsed/active/paused/completed/stopped`；终态折叠键 `goal:${conversation_id}:${epoch}:${status}`；剩余墙钟 `wall_clock_started_at + max_wall_clock_hours*3600000 - now`；预算 chips（active/paused：剩余时间 + 次数；terminal：turns/no-progress）；错误码→文案键映射。
- UI：`ConversationGoalStatus.tsx`（标题栏 pill + 锚定弹层，密度 wide≥920 / compact 760–919 / icon<760，模式沿用 P5-1172 模式：8 态/三密度/弹层 Portal/停续删操作/折叠）；`ConversationGoalModal.tsx`（创建/编辑：text 上限 2000、done_criteria 上限 1000、显示预算 50/4/3、字段级错误 `GOAL_INVALID_INPUT`、criteria 错误 id 独立）；`ChatConversation.tsx` 挂载；13 locale `conversation.json`（+52 行/语，约 50 键，`i18n-keys.d.ts` +50）。
- `20f2f2bb9` 修复（4 文件 +65/−3）：ghost pill `aria-haspopup` 对齐、criteria 错误 `aria-describedby` 分离、补 `GOAL_UNSUPPORTED_CONVERSATION` 变更错误用例。
- 测试文件（新增）：`conversationGoalLocales.test.ts`、`ConversationGoalModal.dom.test.tsx`、`ConversationGoalStatus.dom.test.tsx`、`chatConversationGoal.dom.test.tsx`、`conversationGoalView.test.ts`、`useConversationGoal.dom.test.ts`（具体通过数未在本次回写核对，未复跑）。

## 6. 代码地图

| 层                      | 位置                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AionCore 存储           | `crates/aionui-db/migrations/051_add_conversation_goals.sql`（`conversation_goals` 表：conversation_id PK、user_id、text、done_criteria、status CHECK、pause_reason、epoch、turns_used、wall_clock_started_at、no_progress_count、last_progress_fingerprint、last_continue_at、pending_auto_turn_id、last_terminal_turn_id、last_stop_reason、created_at、updated_at、completed_at；索引 user_status/status_continue） |
| AionCore DTO/事件       | `crates/aionui-api-types/src/conversation_goal.rs`（DTO/请求/响应/payload/错误码/事件名常量；210 行）                                                                                                                                                                                                                                                                                                                  |
| AionCore 领域逻辑       | `crates/aionui-conversation/src/goal/{mod.rs,state.rs,prompt.rs,fingerprint.rs}`（看门狗/HTTP/恢复/状态机/完成标记/进展指纹）                                                                                                                                                                                                                                                                                          |
| AionCore 路由/错误      | `crates/aionui-conversation/src/routes.rs:182-186,499-547,121-144`、`error.rs:95-104,191-194`                                                                                                                                                                                                                                                                                                                          |
| AionCore idle 保护/接线 | `crates/aionui-app/src/commands/cmd_server.rs:341,654-673`（`GoalIdleCleanupCoordinator`）、`router/state.rs`、`services.rs`；`aionui-ai-agent/{agent_task.rs,session_agent.rs,manager/aionrs/agent.rs}`                                                                                                                                                                                                               |
| AionUi 前端             | `common/types/conversation/goalTypes.ts`、`common/adapter/ipcBridge.ts:639-664`、`common/utils/autonomyTime.ts`、`renderer/pages/conversation/goal/{ConversationGoalStatus.tsx,ConversationGoalModal.tsx,useConversationGoal.ts,conversationGoalView.ts}`（+ `.module.css`）、`components/ChatConversation.tsx`、13 locale `conversation.json`、`i18n-keys.d.ts`                                                       |
| 设计/复核               | P5-1174 `1ab4451`、P5-1176 `de4c000`、P5-1215 `0b5edfb`、P5-1218 `%TEMP%\p1218\report.md`                                                                                                                                                                                                                                                                                                                              |

## 7. 已知限制、backlog 与未验证

- 2A 预算固定 50 轮/4h/3 次，不可配置（后续轮次再开放）；无独立 Goal 设置项。
- 不支持 team-owned / 渠道 / 已归档会话（返回 `GOAL_UNSUPPORTED_CONVERSATION` 409；前端隐藏）。
- 完成标记依赖模型遵守提示且仅匹配最后一个非空行；标记在聊天消息渲染中是否不可见未验证。
- 重启恢复、idle 清理保护、真实 30s watchdog、跨进程/慢客户端事件延迟、真实模型触发完成标记均未真机验证。
- **P5-1218 非阻断观察 backlog（4 条）**：① `goal.continued.turn_id` 为 None 时后端省略字段（非 `null`；前端 `turn_id?: string | null` 兼容，文档/测试按缺省口径）；② `goal.continued`/`goal.stopped` payload 无 `epoch`，极端跨 epoch 延迟事件可能使前端 `turns_used` 单调取大（建议后续加 epoch 字段或前端 epoch 守卫）——**已修（`2.2.2-fork.86` 起包含，P5-1810，AionCore `ebeb5ba3`；已出包、未真机）：两 payload 已带 `epoch`（旧帧=0）；前端 epoch 守卫已做（`2.2.2-fork.87` 起包含，P5-1829，AionUi `16d5aaa11`，复核 P5-1830 PASS（P0=0/P1=0/P2=0/P3=5）：`conversationGoalView.ts` 新增导出 `isStaleGoalEventEpoch(eventEpoch, currentEpoch)`，`useConversationGoal.ts` 的 `onContinued`（`setGoal(prev => …)` 内用 `prev.epoch`）与 `onStopped`（`goalRef.current?.epoch`）拦截旧 epoch 事件；epoch 缺失/0 或当前 epoch 未知 → 不拦、保持现行；`onStateChanged` 无守卫留观察项；已出包、未真机）**；③ 输入上限计数口径：后端 `chars().count()` vs 前端 `maxLength`（UTF-16 code unit，emoji 前端更严，无越界）；④ 畸形 JSON body 的 `JsonRejection` 不走 `GOAL_INVALID_INPUT`（前端恒发合法 JSON；可统一映射加固）——**已修（`2.2.2-fork.86` 起包含，P5-1810，AionCore `ebeb5ba3`；已出包、未真机）：`PUT /goal` 缺字段/类型错/非法 JSON → 400 `GOAL_INVALID_INPUT` 固定文案（415/413 不变）**。
- **2027-01-02 P5-1837 复核（观察不排期）**：`onStateChanged` 无 epoch 守卫（见上 ② 观察项）——单流 FIFO 不乱序（广播经单 task 顺序转发，队列满只丢帧不重排）；旧 epoch 晚到只可能来自后端 goal 读-改-写 lost-update（AionCore `crates/aionui-db/src/repository/sqlite_conversation_goal.rs:41-65` `ON CONFLICT(conversation_id) DO UPDATE` 无条件覆盖 `epoch`）或 GET 晚到，前端守卫不能闭环；观察不排期，若后端并发问题被证实应另立 AionCore 项（`design-drafts/p1837/design.md`）。
- **未验证**：未真机（MT-201 pending）；测试/构建未复跑（仅 P5-1218 只读源码契约复核，0 阻断）；未抓真实 HTTP/WS 帧；代码已 push（AionCore `f4b1e3c9`/`2e8e85a7`、AionUi `27dbc319d`/`20f2f2bb9`/`5760a6314`），`2.2.2-fork.71` 起可验。fork.86 F2（P5-1810，AionCore `ebeb5ba3`，`2.2.2-fork.86` 起包含）实施时仅跑受影响 crate 单测（`aionui-api-types` 616 passed / `aionui-conversation` 862 passed）与 clippy/fmt，当轮未跑全量门禁、未 push、未出包、未真机（全量门禁与推送随 `2.2.2-fork.86` 里程碑执行）。
- 验收：见 [MANUAL-TESTS.md](../MANUAL-TESTS.md) MT-201（`2.2.2-fork.71` 起可验；pending）。
