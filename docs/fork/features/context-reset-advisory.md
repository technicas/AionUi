# teammate 上下文/轮次超阈值提醒（REQ-033）

关联：REQ-033（见 [ISSUES.md](../ISSUES.md#req-033)）。设计依据：P5-725 方案 A（用户 2026-12-15 拍板）。**状态：文档先行（P5-726），代码尚未实施**；本文代码映射、env 名与日志原文为设计候选，实施后回写。代码事实截至 AionUi 本地 HEAD `3efd2b9f7`（2026-12-15）——该 HEAD 尚无本功能实现。

## 1. 解决什么问题、用户如何感知

- 团队运行时每个 teammate 的上下文随回合数累积，但没有按角色的回合计数；Lead 不知道哪个成员该清上下文，只能凭经验手动执行 `team_clear_agent_context`。
- 用户感知：当某成员累计成功完成 15 轮（之后每多 10 轮）时，Lead 会收到一条提醒消息并被唤醒一次，由 Lead 决定是否调用 `team_clear_agent_context` 清空该成员上下文；不会自动清空。

## 2. 完整工作流程（方案 A，待实施）

1. **计数**：AionCore `crates/aionui-team/src/scheduler/mod.rs` 的 `AgentSlot` 新增 `completed_turns`、`last_context_advisory_turn`（或等价字段）。仅回合成功终态时 `completed_turns += 1`；失败/取消不计。成员/session 重建时新槽计数自然归零。
2. **阈值判断**：回合成功后检查配置；若启用且 `completed_turns >= next_threshold`（首次 15，之后每 +10：15/25/35…），推进 `last_context_advisory_turn` 到该阈值并触发一次提醒；同一阈值不重复。
3. **提醒写入**：仿 `crates/aionui-team/src/session.rs` 的 `notify_leader_failed_after_side_effect` 新增 `notify_leader_context_reset_advisory`，向 Lead 写 mailbox 通知消息（含成员名、slot_id、已完成回合数、建议调用 `team_clear_agent_context(slot_id=...)`；注明 aionrs 不支持清空、ACP 成员需空闲/无排队）。
4. **主动唤醒**：`WorkSource::ContextResetAdvisory`（Background lane、`resumes_paused_slot=false`、`requires_mailbox_message=true`）经 `wake_leader_after_recovery_message` 唤醒 Lead 一次。Lead 自身不提醒；无 Lead 跳过；paused Lead 不复活。
5. **手动清空与重置**：Lead 调 `team_clear_agent_context` 成功且 `reset_status=Completed` 时重置该槽计数（`reset_status=NotApplied` 不重置）；保留现有权限/适配器检查。
6. **不自动清空**：提醒只是建议，不改变清空语义。

## 3. 配置项、默认值、优先级（待实施确认）

| 配置                                                      | 默认 | 说明                                                   |
| --------------------------------------------------------- | ---- | ------------------------------------------------------ |
| 首次阈值（候选 env `AIONUI_TEAM_CONTEXT_ADVISORY_TURNS`） | 15   | 首次提醒的已完成回合数；`0` 禁用；非法值回退默认 15    |
| 步长（候选 env `AIONUI_TEAM_CONTEXT_ADVISORY_STEP`）      | 10   | 之后每跨该步长再次提醒（15/25/35…）；非法值回退默认 10 |
| 默认开启                                                  | 开   | 不设 env 即为开；仅 `TURNS=0` 禁用                     |

env 名、解析规则与常量位置实施时确定，落地后回写 ISSUES REQ-033 与本节。

## 4. 失败与降级路径（待实施确认）

- 无 Lead（`find_lead_slot_id` 为空）或目标即 Lead 自身 → 不写提醒、不唤醒。
- Lead 处于 paused → 不复活（`resumes_paused_slot=false` 属性约束）。
- 提醒写 mailbox 后唤醒失败/Lead 忙 → 提醒保留在 mailbox，不重复生成同一阈值提醒（`last_context_advisory_turn` 已推进）。
- 成员为 aionrs 后端 → 仍提醒，但文案注明该后端不支持清空；Lead 调用会得到 `Unsupported`。
- 成员正忙/有排队 → Lead 调 `team_clear_agent_context` 会被 `Busy` 拒绝；文案提示等待空闲后重试。
- `team_clear_agent_context` 返回 `NotApplied` → 不重置计数。
- AionCore 重启或成员 session 重建 → 内存计数归零（与清空后重计口径一致）。

## 5. 可观测性（日志关键字，候选，待实施确认）

- `team context reset advisory written`（info；建议字段 `team_id` / `slot_id` / `turns` / `threshold`）
- `team context counter reset`（clear 成功且 Completed 后重置计数）

以上为设计候选原文，实施落地后按实际日志文本回写本节与 ISSUES REQ-033。

## 6. 测试与验收

- 单测/集成（实施时 RED→GREEN）：成功回合 +1；失败/取消不计；15/25 各提醒一次不重复；`TURNS=0` 禁用；非法值回退默认；Lead 自身跳过；无 Lead 跳过；paused Lead 不复活；`WorkSource::ContextResetAdvisory` 属性；clear `Completed` 重置 / `NotApplied` 不重置；提醒文案含关键字段与限制说明；e2e 覆盖写 mailbox + 唤醒路径。
- 人工验收：MT-122（需含新提交的新包；fork.38 不含）。

## 7. 代码地图（设计候选，待实施回写）

| 位置（AionCore）                                       | 作用（计划）                                         |
| ------------------------------------------------------ | ---------------------------------------------------- |
| `crates/aionui-team/src/scheduler/mod.rs`              | `AgentSlot` 计数字段与阈值 API（待实施）             |
| `crates/aionui-team/src/scheduler/state.rs`            | 计数递增/重置 API（待实施）                          |
| `crates/aionui-team/src/event_loop.rs`（或 scheduler） | 回合成功终态递增与阈值触发（待实施）                 |
| `crates/aionui-team/src/session.rs`                    | `notify_leader_context_reset_advisory`（待实施）     |
| `crates/aionui-team/src/work_source.rs`                | `WorkSource::ContextResetAdvisory` 及属性（待实施）  |
| `crates/aionui-team/src/service.rs`                    | `clear_agent_context_inner` 成功时重置计数（待实施） |
| `crates/aionui-app/tests/e2e_team_flow.rs`（或同类）   | 端到端测试（待实施）                                 |

已有前置能力（当前 HEAD 事实，P5-725 已核对）：`team_clear_agent_context` 工具与服务实现、`WorkSource` 与 `wake_leader_after_recovery_message` 唤醒通路、`notify_leader_failed_after_side_effect` 通知模板。

## 8. 已知限制

- 不自动清空；不做前端 UI；不做占用百分比触发（Phase 2）。
- aionrs 成员不支持清空；提醒文案仅注明，不按后端抑制提醒。
- 每次跨阈值唤醒 Lead 一次 Background turn（成本由默认阈值 15 + 步长 10 + 每阈值单次控制）。
- 计数为进程内内存态，重启/会话重建归零。
- 本条目为文档先行；代码、env 名、日志原文均待实施确认。
