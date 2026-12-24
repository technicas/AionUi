# 内置 aionrs 子代理管理（REQ-049）

关联：REQ-049（见 [ISSUES.md](../ISSUES.md#req-049)）、REQ-044（后台任务卡）、REQ-050（hooks）、MT-163。**状态：partial（aionrs `v0.2.23` `6b28450`（含 `17e6f5e` 阶段 A）+ AionCore `fcb608c3`/`4bd21138`（阶段 B）；AionUi 无本功能代码改动（仅台账）；`2.2.2-fork.62` 起包含，`2.2.2-fork.61` 及更早不含；待真机 MT-163；后续 2a/2b 前后端代码均已实施（aionrs `5f98e605`/`6907a0e`/`95588a4` 随 v0.2.24 `4a2c515`；AionCore `a0e21c7b`/`53948ea9`；AionUi `d1a0be56b`/`bc8546a0f`）；批次 C2 单测已过；未真机/未联调/未出包）**。

## 1. 触发与默认行为

- 内置 aionrs 会话中：
  - `Spawn` 向后兼容：默认仍阻塞收集结果，输出格式与既有完全一致；新增可选 `run_in_background`、每任务 `max_turns`/`max_output_tokens`。
  - 新增 6 个 deferred 工具（均受 `ToolPolicy` 过滤；`ListAgents` 为 Info，其余 Exec）：
    - `ListAgents`（`include_closed`）：列表 `id | name | status | turns | tokens | elapsed_ms | prompt_preview`。
    - `SendMessage`（`id`、`message` ≤32 KiB）：running → 排队为下一回合；completed/failed/interrupted → 新回合并复用历史；closed → 拒绝。
    - `WaitAgent`（`ids` 或 `all`、`timeout_ms` ≤30,000，默认 30,000）：等待终态并返回状态/结果/用量。
    - `InterruptAgent`（`id`）：协作取消（在 LLM 流等待/轮次/工具轮边界停止，当前工具先完成）；状态 `interrupted`，历史保留可恢复。
    - `ResumeAgent`（`id`、可选 `message`）：恢复 interrupted/completed/failed；缺省提示 `Continue from where you stopped and complete the original task.`。
    - `CloseAgent`（`id`）：中断并释放引擎/名额；终态不可恢复，幂等。
  - 状态：`running`/`completed`/`failed`/`interrupted`/`closed`；子代理 ID 格式 `sa_<UUIDv7 末 8 位>`；沿用 `auto_approve=true`、session 关闭、child policy 只收窄；工具集沿用现有子代理工具（Read/Write/Edit/ExecCommand/Grep/Glob，不可递归 `Spawn`）；继承父 hooks。
- **AionCore**：`capability/subagent_bridge.rs`（`4bd21138`）在 `BackendOutputSink::emit_subagent_update` 接线（**非** ProtocolSink），复用 `WorkflowCard::new_subagent` / `ToolProgress::BackgroundTask{task_kind:Subagent}` 投影为既有 `tool_call`/`tool_group` 后台卡；`live_background_tasks()` 合并后台任务与运行中子代理计数（idle scanner 保护）；`request_stop` 调 `close_all()`；`kill_and_wait` 调 `close_all_and_wait()`；error/cancel/kill 结算卡片。
- **AionUi**：无代码改动；复用既有 `formatToolProgress`（`toolSteps.workflow.subagent`）与 `TurnActivityRow` 的 `subagent`/`background_task` 块。
- **后续 2a/2b（2026-12-21/22，本地未 push/未真机）**：aionrs `5f98e605`（2a 后台完成通知父回合：`SubagentNotifier`/`notify_parent` 默认 true/`notify_excerpt_chars` 默认 1000）、`6907a0e`（2b 轻量 `subagent_step` 事件 + `steps_total`）、`95588a4`（`subagent_update` 增 `result_excerpt`/`error_excerpt` ≤1000）已随 `v0.2.24` `4a2c515` 发布；AionCore `a0e21c7b`（2a 卡面元数据 `TurnActivityBlock.subagent`）、`53948ea9`（2b 消费 `SubagentStep` 事件 → 活动摘要子步骤 children，`MAX_SUBAGENT_STEP_CHILDREN=30`；`subagent_meta` 填 result/error excerpt+steps_total）；AionUi `d1a0be56b`（子代理状态卡+完成通知、13 locale 31 键）、`bc8546a0f`（步骤嵌套行 `SubagentStepsView`/`SubagentStepList`、>30 折叠/`steps_total` 省略提示）。
- `2.2.2-fork.62` 起包含；`2.2.2-fork.61` 及更早不含。

## 2. 配置

用户级 aionrs `config.toml` 新增 `[subagent]`（项目级 `.aionrs.toml` 忽略并 warn；越界钳制并 warn）：

| 键                  | 默认 | 范围         | 说明                                                                             |
| ------------------- | ---- | ------------ | -------------------------------------------------------------------------------- |
| `max_parallel`      | 5    | 1..=16       | 同时运行上限（后台 running + 前台 `Spawn` 批次合计；超限明确报错不排队）         |
| `max_turns`         | 200  | 1..=1000     | 每个子代理单次运行最大轮次                                                       |
| `max_output_tokens` | 4096 | 256..=32,768 | 每个子代理单次响应输出 token 上限                                                |
| `max_total`         | 32   | 1..=128      | 会话内保留条目上限（含 completed/failed/interrupted，不含 closed；超限拒绝新建） |

无 UI 设置项。

## 3. 代码地图

| 层                     | 位置                                                                                                                                                                                                                                            | 说明                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| aionrs 配置            | `crates/aion-config/src/subagent.rs`、`config.rs`                                                                                                                                                                                               | `[subagent]` 默认/钳制/仅用户级合并                                                                                             |
| aionrs 运行时/工具     | `crates/aion-agent/src/subagent/{mod,manager,runtime,state,tools}.rs`、`spawn_tool.rs`、`engine.rs`（协作取消）、`bootstrap.rs`                                                                                                                 | `SubagentManager`、驱动任务、6 工具、`Spawn` 扩展（`v0.2.23`，阶段 A `17e6f5e`）                                                |
| aionrs 事件            | `crates/aion-agent/src/output/{sink,protocol_sink,null_sink}.rs`、`crates/aion-protocol/src/events.rs`                                                                                                                                          | `OutputSink::emit_subagent_update`、`SubagentUpdateEvent`、`ProtocolEvent::SubagentUpdate`                                      |
| AionCore               | `capability/subagent_bridge.rs`（+198）、`capability/subagent_bridge_test.rs`、`capability/backend_output_sink.rs`（+107）、`manager/aionrs/agent.rs`（`4bd21138`）；`Cargo.toml`/`Cargo.lock`（`fcb608c3`）                                    | 事件→`WorkflowProgress` 卡、live 计数、stop/kill 清理                                                                           |
| AionUi                 | 无代码改动                                                                                                                                                                                                                                      | `common/chat/toolStepText.ts`、`TurnActivityRow.tsx` 既有渲染                                                                   |
| 后续 2a/2b（aionrs）   | `crates/aion-agent/src/subagent/{notifier,steps,state,manager}.rs`、`engine.rs`、`bootstrap.rs`、`output/{sink,protocol_sink}.rs`、`crates/aion-protocol/src/events.rs`（`v0.2.24` `4a2c515` 含 `5f98e605`/`6907a0e`/`95588a4`）                | 后台完成通知、`subagent_step` 事件、`steps_total`、`result_excerpt`/`error_excerpt`                                             |
| 后续 2a/2b（AionCore） | `protocol/events/mod.rs`、`capability/{subagent_bridge.rs,backend_output_sink.rs}`、`aionui-conversation/src/{stream_relay.rs,turn_activity.rs,turn_activity_persistence.rs}`、`aionui-channel/src/message_service.rs`（`a0e21c7b`/`53948ea9`） | `TurnActivityBlock.subagent`；`SubagentStep` 仅喂 TurnActivity 快照（不转发 WS/不落消息行）；`on_subagent_step`（≤30 children） |
| 后续 2a/2b（AionUi）   | `common/chat/subagent.ts`、`TurnActivity/{SubagentStepsView,TurnActivityRow,SubagentStatusPill,SubagentExcerpt}.tsx`、`Subagent/{SubagentStatusCard,SubagentStepList}.tsx`、`SubagentLiveAnnouncer.tsx`（`d1a0be56b`/`bc8546a0f`）              | 状态卡/完成通知/unseen；活动摘要子步骤 children 与经典步骤列表                                                                  |

## 4. 已知限制

- 后台子代理完成不主动通知父回合（父代理需 `WaitAgent`/`ListAgents` 获取）。（**2026-12-22 补注：aionrs 2a notifier 已实现 `5f98e605`，AionCore 接线/联调未做**）
- 子代理内部工具步骤不嵌套展示（仅 subagent 状态卡 + 最终结果）。（**2026-12-22 补注：活动摘要 children 已实施 AionCore `53948ea9` + AionUi `bc8546a0f`；经典模式 `content.subagent` 嵌套未做（本轮范围外）**）
- 无自动超时（需父代理 `InterruptAgent`/`CloseAgent` 或会话停止清理）。
- 状态仅内存：会话重开/进程重建后列表为空，旧结果仅留在父 tool_result。
- 沿用 `auto_approve=true`（无审批通道，依赖 workspace 写边界 + child policy 收窄）。
- 子代理继承父 hooks（config clone）；子代理不注册 `AskUserQuestion`/`Memory`/`Spawn`；子代理工具集沿用现有 6 工具。
- `InterruptAgent` 为协作取消，最多等待 5,000 ms 生效（当前工具执行完成后再停）。
- `ResumeAgent` 缺省续跑提示为固定英文 `Continue from where you stopped and complete the original task.`。
- ID 为 UUIDv7 末 8 位（`sa_<8 hex>`）；并发超限报错、`max_total` 超限拒绝新建（不自动回收）；无上限 UI 设置。
- `SubagentUpdate` 经 `BackendOutputSink::emit_subagent_update` 接线（非 `ProtocolSink` 路线）；未真机验证（MT-163 pending）。
- **类型展示注（AionUi，P5-1306）**：子代理 classic 卡（full + legacy minimal）与 V2 活动行按 `agent_type` 显示只读类型 chip——`explore`/`verifier`/`fork` 本地化主色淡底，自定义/未知原文中性灰（归一≤32 字符 + `title` 全名 + CSS ellipsis）；`general`/缺字段不显示且保持既有 DOM（classic 回退 `kindLabel`「Subagent」、V2 不包 `.rowTitleLine`）。详见 [subagent-types.md](./subagent-types.md) §3/§4；未真机（MT-208 pending）。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-163（`2.2.2-fork.62` 起可验；pending）。
