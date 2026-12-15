# teammate 上下文/轮次超阈值提醒（REQ-033）

> **superseded（2026-12-15，P5-738）：本文档对应的 REQ-033 已由 [REQ-034](./team-context-compact-or-clear.md) 取代。** 旧「回合计数 15/25/35 + 写 Lead 通知 + Background 唤醒」实现（AionCore `638b1adb`）随 fork.39 发布后不再维护，将在 REQ-034 实施中整体移除（含 `AIONUI_TEAM_CONTEXT_ADVISORY_*` 配置、`WorkSource::ContextResetAdvisory` 与 MT-122）。以下内容仅作历史记录保留；当前有效方案见 `features/team-context-compact-or-clear.md` 与 [ISSUES.md](../ISSUES.md#req-034)。

关联：REQ-033（见 [ISSUES.md](../ISSUES.md#req-033)）。设计依据：P5-725 方案 A（用户 2026-12-15 拍板）。**状态：已实施 AionCore `638b1adb`（父 `92ba5450`，9 文件 +917/−0，无 AI 签名）+ 单测通过，待 MT-122 真机**；代码事实与行号基于 `638b1adb` 提交对象（2026-12-15）。P5-731 静态复核 + lib/定向复跑通过（无阻断，`%TEMP%\p731\report.md`）。

## 1. 解决什么问题、用户如何感知

- 团队运行时每个 teammate 的上下文随回合数累积，此前没有按角色的回合计数；Lead 不知道哪个成员该清上下文，只能凭经验手动执行 `team_clear_agent_context`。
- 用户感知：当某成员累计成功完成 15 轮（之后每多 10 轮）时，Lead 会收到一条提醒消息并被唤醒一次，由 Lead 决定是否调用 `team_clear_agent_context` 清空该成员上下文；不会自动清空。

## 2. 完整工作流程

1. **计数**：`scheduler/mod.rs:177-182` `AgentSlot` 新增 `completed_turns`、`last_context_advisory_turn`（新槽初始 0，`scheduler/agent_lifecycle.rs:18-19`）。`scheduler/state.rs:289-346` `record_successful_turn` 仅在回合成功终态 `saturating_add(1)`；失败/取消/Steered/StaleOwner 不计；`turns==0` 禁用且不计数。
2. **阈值判断**：`record_successful_turn` 计算 `next_threshold = last==0 ? turns : last+step`；`completed_turns >= next_threshold` 时把 `last_context_advisory_turn` 推进到该阈值并返回 `ContextAdvisoryTrigger{turns, threshold}`（首次 15，之后 25/35…；同一阈值不重复）。
3. **触发点**：`event_loop.rs:742-770` 成功分支 `complete_batch_with_ack` 返回 `CommitResult::Committed` 后调用 `record_successful_turn`。命令回合（如 `/compact`）成功、BUG-048 `Retry` 重投后再次成功也会计数（每次成功终态各 +1）；Lead 自身成功回合同样计数并推进阈值，但通知按「slot 即 Lead」跳过。
4. **提醒写入**：`session.rs:2702-2758` `notify_leader_context_reset_advisory(slot_id, turns, threshold)` 向 Lead 写 mailbox：`mailbox.write(to=lead_slot_id, from="team_system", MailboxMessageType::Message, content, Some("Context reset suggested"))`（正文模板 `session.rs:3480-3486`，含成员名、slot_id、已完成回合数、阈值、建议 `team_clear_agent_context(slot_id=...)`、仅建议不自动清、aionrs 不支持清空、ACP 需空闲/无排队）；info 日志后调用 `enqueue_system_work(&lead_slot_id, WorkSource::ContextResetAdvisory, Some(notice.id), None)` 唤醒 Lead 一次。
   - 未用 `wake_leader_after_recovery_message`：该 helper 按 `from_agent_id == source_slot_id` 查未读消息，而本通知 sender 为 `team_system`，用 helper 会匹配不到；直接带 `notice.id` 入队等价且精确绑定该通知，走同一 event-loop notify 路径。
5. **手动清空与重置**：`service.rs:3445-3465` `clear_agent_context_inner` 仅在 `reset_status=Completed` 返回前调用 `reset_context_advisory_counter(slot_id)`（置 0 并返回旧值）：成功 info `team context counter reset`，失败 `warn!` `team context counter reset failed` 不阻断响应；`NotApplied` 早退不重置；`Completed` 但 `runtime_status=Failed` 仍重置。
6. **不自动清空**：提醒只是建议，不改变清空语义（保留现有 LeadOnly/busy/unsupported 检查与提示投影）。

## 3. 配置项、默认值、优先级

| 配置                                 | 默认 | 说明                                                                           |
| ------------------------------------ | ---- | ------------------------------------------------------------------------------ |
| `AIONUI_TEAM_CONTEXT_ADVISORY_TURNS` | 15   | 首次提醒的已完成回合数；`0` 禁用（不计数不提醒）；空白/非法/超 u32 范围回退 15 |
| `AIONUI_TEAM_CONTEXT_ADVISORY_STEP`  | 10   | 之后每跨该步长再次提醒（15/25/35…）；`<1`/非法回退 10                          |
| 默认开启                             | 开   | 不设 env 即为开；仅 `TURNS=0` 禁用                                             |

- 解析实现：`scheduler/mod.rs:103-165`（`ContextAdvisoryConfig::from_env/from_values`）。
- 读取时机：`from_env()` 在 `TeammateManager::new`（`scheduler/mod.rs:261`）构造时读取一次；运行中改 env 不生效，需重启 AionCore 或重建 session；`set_context_advisory_config` 仅 `#[cfg(test)]`。
- 代码中无环境变量优先级叠加（仅 env > 常量默认）。

## 4. 失败与降级路径

- 无 Lead（`find_lead_slot_id` 为空）→ `warn!` `context reset advisory skipped because no lead exists`，不写提醒不唤醒。
- 目标即 Lead 自身 → `warn!` `context reset advisory skipped because the slot is the lead`，不写提醒不唤醒（计数仍递增、阈值仍推进）。
- 触发时 `notify_leader_context_reset_advisory` 出错 → `warn!` `team context reset advisory notification failed`（`event_loop.rs:754-761`）；计数更新出错 → `warn!` `team context turn counter update failed`（`:765-770`）；均不阻断回合 ack 流程。
- Lead 处于 paused → `WorkSource::ContextResetAdvisory` 为 Background 且 `resumes_paused_slot=false`，enqueue 成功但 coordinator 不唤醒，通知留未读待后续唤醒。
- Lead 无 event loop/休眠或忙 → 通知保留在 mailbox；同一阈值不重复生成（`last_context_advisory_turn` 已推进）。
- 成员为 aionrs 后端 → 仍提醒，但文案注明该后端不支持清空；Lead 调用会得到 `Unsupported`。
- 成员正忙/有排队 → Lead 调 `team_clear_agent_context` 会被 `Busy` 拒绝；文案提示等待空闲后重试。
- `team_clear_agent_context` 返回 `NotApplied` → 不重置计数；`Completed` 但 `runtime_status=Failed` → 仍重置计数。
- AionCore 重启或成员 session 重建 → 内存计数归零（与清空后重计口径一致）。

## 5. 可观测性（日志关键字，实际原文）

- info `team context reset advisory written`：字段 `team_id` / `slot_id` / `lead_slot_id` / `turns` / `threshold`
- info `team context counter reset`：字段 `team_id` / `slot_id` / `conversation_id` / `previous_completed_turns`
- warn `context reset advisory skipped because no lead exists`
- warn `context reset advisory skipped because the slot is the lead`
- warn `team context reset advisory notification failed`
- warn `team context turn counter update failed`
- warn `team context counter reset failed`

## 6. 测试与验收

- 新增 13 条 lib 单测（未改 `e2e_team_flow.rs`）：
  - scheduler 4：`context_advisory_config_reads_defaults_zero_disable_and_invalid_fallback`、`successful_turns_fire_advisory_once_at_15_and_25`、`successful_turn_thresholds_honor_injected_config_and_zero_disables`、`reset_context_advisory_counter_restarts_from_zero`；
  - work_source 1：`context_reset_advisory_wakes_lead_without_resuming_a_paused_slot`；
  - session 6：`notify_leader_context_reset_advisory_writes_team_system_notice_and_enqueues_wake`、`notify_leader_context_reset_advisory_skips_lead_and_missing_lead`、`successful_turns_feed_context_advisory_and_trigger_once_without_counting_failures`、`context_advisory_disabled_does_not_count_or_notify`、`lead_successful_turns_do_not_emit_self_advisory`、`cancelled_turn_does_not_increment_context_advisory_counter`；
  - service 2：`clear_agent_context_completed_resets_context_advisory_counter`、`clear_agent_context_not_applied_keeps_context_advisory_counter`。
- 验证数字（`%TEMP%\p728\` 日志 + P5-731 复跑）：RED 定向 11 条 `test result: FAILED. 4 passed; 7 failed; 0 ignored; 0 measured; 597 filtered out`（7 条失败断言：`context_advisory_counter_restarts_from_zero` `Some((0, 0)) vs Some((4, 3))`、`successful_turns_fire_advisory_once_at_15_and_25` `[] vs [(15, 15, 15), (25, 25, 25)]`、通知 `advisory notice must be written to the lead mailbox`、clear Completed `Some((0, 0)) vs Some((4, 4))`、clear NotApplied `Some((0, 0)) vs Some((3, 2))`、feed `Some((0, 0)) vs Some((1, 0))`、cancelled `the cancelled turn must not count`）；GREEN 筛选 `11 passed; 0 failed; 597 filtered; 0.06s`；`cargo test -p aionui-team --lib` `608 passed; 0 failed`（3.11s 复跑）；`cargo test -p aionui-team` 合计 `882 passed / 0 failed`（6 ignored）；`cargo fmt --all -- --check` EXIT=0（P5-731 复跑），clippy/diff-check 实施回报 exit 0（P5-731 未复跑 clippy）。
- 人工验收：MT-122（fork.39 起包含 AionCore `638b1adb`）。

## 7. 代码地图（基于 `638b1adb`）

| 位置（AionCore）                                            | 作用                                                                                               |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `crates/aionui-team/src/scheduler/mod.rs:103-165`           | `ContextAdvisoryConfig` / `ContextAdvisoryTrigger` / 默认值与 env 解析                             |
| `crates/aionui-team/src/scheduler/mod.rs:177-182`           | `AgentSlot.completed_turns` / `last_context_advisory_turn` 字段                                    |
| `crates/aionui-team/src/scheduler/state.rs:289-346`         | `record_successful_turn` / `reset_context_advisory_counter`（+测试用 `context_advisory_state`）    |
| `crates/aionui-team/src/scheduler/agent_lifecycle.rs:18-19` | 新槽计数初始化 0                                                                                   |
| `crates/aionui-team/src/event_loop.rs:742-770`              | 成功终态计数与触发通知 + warn                                                                      |
| `crates/aionui-team/src/session.rs:2702-2758`               | `notify_leader_context_reset_advisory`（写 `team_system` 通知 + `enqueue_system_work`）            |
| `crates/aionui-team/src/session.rs:3480-3486`               | `context_reset_advisory_notice` 文案模板                                                           |
| `crates/aionui-team/src/work_source.rs:38-41,113`           | `WorkSource::ContextResetAdvisory`（Background/不从 paused 恢复/Display `context_reset_advisory`） |
| `crates/aionui-team/src/service.rs:3445-3465`               | `clear_agent_context_inner` 在 `Completed` 分支重置计数与日志                                      |
| `crates/aionui-team/src/test_utils.rs:459,1253-1262`        | 测试夹具（`#[cfg(test)]`）                                                                         |

测试全为 lib 单测 13 条；`crates/aionui-app/tests/e2e_team_flow.rs` 未改。

## 8. 已知限制与未验证（含 P5-731 低项，本批未修，记录待后续）

- 不自动清空；不做前端 UI；不做占用百分比触发（Phase 2）。
- aionrs 成员不支持清空；提醒文案仅注明，不按后端抑制提醒。
- 每次跨阈值唤醒 Lead 一次 Background turn（成本由默认阈值 15 + 步长 10 + 每阈值单次控制）。
- 计数为进程内内存态，重启/会话重建归零。
- env 在构造 `TeammateManager` 时读取一次，运行中改 env 需重启/重建 session。
- `scheduler/tests.rs` `successful_turns_fire_advisory_once_at_15_and_25` 依赖宿主 env（宿主设了 `AIONUI_TEAM_CONTEXT_ADVISORY_*` 会失败；测试未显式注入默认）。
- 极大 `u32`（如 `4294967295`）被接受；计数/阈值饱和到 `u32::MAX` 后理论每次成功都会重复触发（实际不可达）。
- `rebuild_interest_cache` 属测试全局副作用（不影响生产）。
- 无 Lead 真被唤醒并消费通知的端到端测试（session 测试仅断言 mailbox + Queued intent，与共用 `enqueue_system_work` 路径一致）；Lead 无 event loop/休眠时通知延迟到下次唤醒。
- 未真机验证 MT-122。
