# 会话压缩咨询（Compaction Consult）

关联：REQ-021 / REQ-023（见 [ISSUES.md](../ISSUES.md#req-023)）。**团队（非 Lead 团队成员会话）范围的三选一扩展（`[COMPACT_NOW]`/`[CLEAR_NOW]`/`NO_COMPACT`，选 CLEAR 自动清空）见 REQ-034 与 [team-context-compact-or-clear.md](./team-context-compact-or-clear.md)**——现有阈值/行为（60%/75%/step 0/60s/不可见/禁工具/抢占）在该扩展中保持不变，普通单会话仍按本文。代码事实截至 AionUi/AionCore 本地 HEAD `d45683119` / AionCore 工作树（2026-12-12 读取）。

## 1. 解决什么问题、用户如何感知

- 长会话接近上下文上限时，由软件在回合结束后**静默询问模型是否压缩**，而不是等模型自己想起来或用户手动 `/compact`。
- 用户感知：达到阈值后，有时会看到「上下文已压缩」提示，输入框旁的用量指示器在下一轮下降；其余过程不可见（咨询回合的流不展示）。
- 另有 75% 强制兜底：模型拒绝也会强制压缩（`COMPACT_FORCE_PERCENT`）。

## 2. 完整工作流程

1. **每回合结束**：pump 处理 terminal 后调用 `maybe_consult_on_terminal`（`crates/aionui-ai-agent/src/session_agent.rs:344-360`；调用点 `:4389`）。
2. **判断**：读取本回合的 `user_input_during_turn`（是否为 true）、`consult_in_flight` / `compact_in_flight`、`last_usage_percent()`、`last_consult_percent`，交给 `should_consult`（`crates/aionui-ai-agent/src/compact_policy.rs:124-144`）：
   - `!enabled || busy || user_queued` → false；
   - `percent < start_percent` → false；
   - `step_percent=0`（默认，P5-277）时不看涨幅，每个 terminal 都问；`>0` 时才要求涨幅 ≥ `step_percent`。
3. **调度**：通过 `consult_tx` 发出百分比（`session_agent.rs:360`），随后由咨询任务派发一个**不可见回合**（日志 `compact consult: invisible turn dispatched`，`session_agent.rs:969`）。
4. **判定回答**：模型只允许回 `[COMPACT_NOW]` 或 `NO_COMPACT`（`COMPACT_CONSULT_PROMPT`，`compact_policy.rs:38`）；标记过滤器识别独立一行（`CompactMarkerFilter`）。
5. **执行/记录**：批准 → 触发压缩（日志 `model approved compaction`）；拒绝/无明确回答 → 记录 `last_consult_percent`（仅日志），下一回合结束仍会再问（日志 `model declined` / `no clear answer`）。
6. **强制**：`should_force(percent, already_compacted)` 在 ≥75% 且未压缩过时为 true（`compact_policy.rs:179-181`）。

> 已知行为：咨询回合本身被 `consult_turn` 抑制，其帧不送前端、不落库（`session_agent.rs:4288` 附近的 `if consult_turn { continue; }`）。

## 3. 配置项、默认值、优先级

| 配置                                   | 默认 | 说明                                                                   |
| -------------------------------------- | ---- | ---------------------------------------------------------------------- |
| `AIONUI_COMPACT_CONSULT_ENABLED`       | 开   | 显式关闭后永不咨询（`compact_policy.rs:72-79`）                        |
| `AIONUI_COMPACT_CONSULT_START_PERCENT` | 60   | 咨询起点（`COMPACT_PROMPT_PERCENT`，`compact_policy.rs:16`）           |
| `AIONUI_COMPACT_CONSULT_STEP_PERCENT`  | 0    | 上次询问后的最小涨幅；`0` = 每回合都问（P5-277，旧默认 1 已移除）      |
| `AIONUI_COMPACT_CONSULT_TIMEOUT_SECS`  | 60   | 咨询回合超时（`COMPACT_CONSULT_TIMEOUT_SECS`，`compact_policy.rs:33`） |
| 强制阈值                               | 75   | 代码常量，不可配（`COMPACT_FORCE_PERCENT`，`compact_policy.rs:20`）    |

优先级：环境变量 > 默认值；每个 SessionAgentTask 在创建时读取一次（`session_agent.rs:807`），改环境需重建会话。

## 4. 失败与降级路径

- 咨询回合超时 → 记 `NO_COMPACT` 并释放（日志 `compact consult: evaluation timed out`，`session_agent.rs:1055`）。
- 咨询回合出现工具调用/权限请求 → 取消并把本轮当作无明确回答（`:1009`）。
- 用户消息抢占 → 不 Cancel 用户回合，等其结束后释放（`:1045`、`:1096`）。
- 模型拒绝或回答不可解析 → 不压缩，仅记录本次百分比（`:408`、`:428`）。
- 用量未知（`percent=None`）→ 永不咨询（`compact_policy.rs:134-136`）。

## 5. 可观测性（日志关键字）

- `compact consult: scheduling invisible consultation turn`
- `compact consult: invisible turn dispatched`
- `compact consult: model approved compaction` / `model declined` / `no clear answer`
- `compact consult: evaluation timed out`
- `compact: seeded context usage from persisted runtime state`（每次任务新建后从 DB 快照恢复百分比）
- 注意：`should_consult` 返回 false 时**没有日志**，`user_queued`/`busy` 造成的跳过不可见（P5-238 诊断即因此需要从侧面证据推断）。

## 6. 测试与验收

- 单测：`compact_policy.rs` 的 `consult_asks_every_terminal_by_default`、`consult_requires_no_queued_user_message_and_no_compaction_in_flight`、`consult_step_is_configurable`、`zero_consult_step_means_ask_every_terminal`、`consult_config_parses_env_values_with_defaults_and_clamps`；`session_agent.rs` 的 `consult_is_asked_on_every_terminal_at_the_same_level`。
- `session_agent.rs` 咨询相关测试（`maybe_consult_on_terminal`，`:8223` 起）。
- 人工验收：无独立 MT（历史遗留；真机表现为「压缩后用量下降」，见 BUG-045/BUG-052 的 MT-065）。

## 7. 代码地图

| 位置                                                    | 作用                                       |
| ------------------------------------------------------- | ------------------------------------------ |
| `crates/aionui-ai-agent/src/compact_policy.rs:16,20,33` | 阈值/超时常量                              |
| `crates/aionui-ai-agent/src/compact_policy.rs:45-79`    | `ConsultConfig`、环境解析                  |
| `crates/aionui-ai-agent/src/compact_policy.rs:124-144`  | `should_consult`                           |
| `crates/aionui-ai-agent/src/compact_policy.rs:179-181`  | `should_force`（75%）                      |
| `crates/aionui-ai-agent/src/session_agent.rs:344-360`   | `maybe_consult_on_terminal`                |
| `crates/aionui-ai-agent/src/session_agent.rs:807`       | 每会话读取配置                             |
| `crates/aionui-ai-agent/src/session_agent.rs:1134-1161` | `seed_usage_from_persisted`                |
| `crates/aionui-ai-agent/src/session_agent.rs:1246-1250` | mid-turn steer 置 `user_input_during_turn` |
| `crates/aionui-ai-agent/src/session_agent.rs:969,1055`  | 咨询派发 / 超时                            |

## 8. 已知限制与未验证场景

- **user_queued 语义过保守（推断，P5-238 证据链）**：`user_input_during_turn` 由任意 mid-turn steer 置位；团队 teammate 每回合都被 Lead steer 时会一直挡住咨询，即使 steer 已在同一回合内完成。8bc0fec8（73.8%）从未触发即此原因。
- 每 terminal 的精确 percent 未落日志（只有 seed 时的百分比），无法从现有 info 日志逐回合还原。
- 咨询回合在 aionrs 后端的可用性：aionrs 无 SessionAgentTask pump，本机制不适用（见 BUG-037）。（**2026-12-22 补注：BUG-037 Phase 2 已实施独立 aionrs 咨询 worker（AionCore `2c0750e4`，不走 SessionAgentTask pump；`effective_autocompact_threshold`/终态后不可见咨询/内部 `/compact`/`CODE_COMPACTION_COMPLETED` Tips 转发）；`%TEMP%\p1099\` 测试通过（ai-agent 1386/conversation 791/channel 404/app 1031，0 failed）；未真机 MT-120**）
- 未逐模式验证（default/auto_edit/yolo）下咨询是否受权限卡影响；代码处理是「出现权限即取消咨询」。
- **aionrs 微压缩默认关**：`[compact] micro_time_only` 为评估支撑开关（REQ-061，见 ISSUES `#req-061`；`2.2.2-fork.79` 起，aionrs `720001bea` P5-1387）；仅 `micro_enabled && micro_time_only` 时微压缩只走时间触发（`micro_gap_seconds`），默认/其他组合与现状一致；本文件所述 AionCore 侧压缩咨询不受影响。
