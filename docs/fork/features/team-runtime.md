# 团队运行态（Team Runtime）

关联：REQ-025 / REQ-026 / REQ-029 / REQ-030，BUG-040 / BUG-046 / BUG-047 / BUG-048 / BUG-050，以及 2026-12-12 上游入册的团队类 BUG-054–BUG-082。设计文档：doc-center `01-oa-dev/plans/2026-12-12-aionui-team-runtime-reconciliation-design.md`。代码事实截至本地 HEAD（2026-12-12 读取）。

## 1. 解决什么问题、用户如何感知

- 多个 agent（Lead + teammates）在同一个团队里并行工作：Lead 拆解与派活，teammate 执行并回报。
- 用户感知：团队页每列一个成员、实时状态圆点、消息/任务板；成员忙碌时可插队（steer），一轮结束后结果可见。

## 2. 完整工作流程

1. **建团队/加成员**：`aionui-team` 创建 team + 每个 slot 的会话与运行时；成员 runtime 先 attach（`service.rs` 的 `ensure_session_inner` / member_runtimes）。
2. **派活**：Lead 通过 `team_send_message` 写入目标 slot 的 mailbox；事件循环取信并调用 `AgentTurnExecutionPort::run_agent_turn`（`aionui-app/src/router/team_conversation_adapters.rs:63-140`），最终走 `ConversationService::run_agent_turn`——与普通会话同一套 Session/ACP 运行时。
3. **执行中插队**：teammate 回合运行中收到 mailbox 批次 → `try_steer_turn`（`team_conversation_adapters.rs:159-170`）→ `ConversationService::try_steer_team_turn`（`crates/aionui-conversation/src/service.rs:3980-4012`）→ `agent.deliver_midturn`，CLI 侧显示 Steer。
4. **状态**：执行开始/结束更新 slot 状态并广播 `team.agentStatusChanged`（`crates/aionui-team/src/events.rs:70-78`；`scheduler/state.rs:8-20`）；REST `GET /api/teams/{id}` 也会带成员 status。
5. **回合结束**：terminal → 团队任务板 promote/完成；成员回到 idle；direct-Session 在释放 turn claim 前等待 `live_background_tasks()` 排空（100ms 轮询 / 30s 上限，BUG-076 已修 `dac6543f`）。
6. **空闲回收**：空闲达 30 分钟（默认）→ idle scanner 每 60s 扫描 → `kill_and_wait(IdleTimeout)`；每轮扫描前先用活跃会话集合对账旧 JSON 注册表，身份门控（`start_time_ticks`）后回收孤儿进程（BUG-061 已修，`1558d9fc`）。
7. **删除成员/团队**：删除团队现在与 ensure 串行（全程持每团队成员锁），先 stop 会话并逐成员杀进程，再逐个删除成员会话（删除钩子会再 kill 一次）；删除失败兜底 `kill_and_wait(TeamDeleted)`，逐成员删除后再 sweep 一次仍在 manager 的成员任务（BUG-059 已修，`951a822f`）。移除 slot 前的对账开关仍在 P5-237 实现中（开关名待 P5-237 完成后核对，当前不要按已存在配置使用）。

## 3. 配置项、默认值、优先级

| 配置                 | 默认                         | 说明                                                                                                                                                                                          |
| -------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 移除 slot 前对账开关 | 待 P5-237                    | 开关名与默认值待 P5-237 完成后核对；当前候选见 `feature_flags.rs:75-80`（未定稿）                                                                                                             |
| 团队空闲回收         | 30 分钟                      | AionCore idle scanner（`solo/team_timeout_secs=1800`，扫描 60s；env `AIONUI_IDLE_TIMEOUT_SECS` / `AIONUI_TEAM_IDLE_TIMEOUT_SECS` / `AIONUI_IDLE_SCAN_INTERVAL_SECS` 可覆盖，阈值下限 5 分钟） |
| 成员权限             | 合成助手硬编码 `auto`        | `spawn_support.rs:866`、`:1283`（BUG-057/上游 #4356，open）                                                                                                                                   |
| steer 回执等待       | 由 conversation runtime 决定 | `SteerAckKind`（`service.rs:412-424`）                                                                                                                                                        |

无按角色的阈值配置；团队规模/列数由前端 REQ-014 控制。

## 4. 失败与降级路径

- 目标 runtime 未就绪 → 有界等待/排队，失败时回 `TEAM_RUNTIME_NOT_READY`（上游 #4343 仍 open）。
- teammate 忙 → mailbox 批次尝试 steer；CLI 拒绝（回合已结束）→ 回退为开新回合。
- 成员被移除时若有在途 batch → 默认行为直接杀进程；开启 reconcile 后先终态化（`slot_removed` 分类，`work_coordinator/coordinator.rs:1546`）。
- 团队 MCP rebuild → `kill_and_wait(reason=TeamMcpRebuild)`（`crates/aionui-team/src/provisioning.rs:560-567`）；BUG-062 已修（`24594144`）：reserve 跳过 Running、attach kill 前二次校验、cleanup 跳过活跃回合，显式 restart 保留原行为（单测验证，真机待验）。
- 回合 Finish 后仍有后台容器（workflow / background bash / subagent）→ BUG-076 已修（`dac6543f`）：release claim 前等 `live_background_tasks()` 归零，100ms 轮询、30s 上限，超时 warn 降级；legacy ACP 无后台计数，对 ACP 是 no-op（单测验证，真机待验）。
- 成员/会话切模型（agy）→ BUG-082 已修（`9a7b5f0e`）：`SetModel` 写入 live `model_override` 并 emit `ConfigChanged`，`effective_model()` 优先 override，下一回合 spawn 的 `--model` 生效（单测验证，真机待验；只影响 agy，claude/codex 不变）。
- 空闲回收后进程幸存（kill 失败/未确认退出）→ BUG-061 已修（`1558d9fc`）：`kill` 失败重新注册 task；idle scanner 每轮按活跃会话对账旧 JSON 注册表，按进程 start time 身份门控后 kill 孤儿，失败保留行重试；消息超时「无 lead / lead 即卡住 slot」补 warn（单测验证，真机待验）。
- 团队删除 → BUG-059 已修（`951a822f`）：`remove_team` 全程持成员锁与 ensure 串行；会话删除失败兜底 `TeamDeleted` kill；删后 sweep 再杀仍注册的成员；teardown 3s 超时记 warn（单测验证，真机待验）。在飞 attach 的最后窗口（attach 在取锁前 spawn）理论仍可能漏。
- 邮箱并发读写 → 当前 `sqlite_team.rs:197-199` 用 deferred 事务，可能 `database is locked`（BUG-054，open）。

## 5. 可观测性（日志关键字）

- `team steer committed` / `team steer lifecycle echo received` / `claude dispatch(Steer)`
- `background stream watcher started`（每个会话一条）
- `team.agentStatusChanged` 事件（WS）
- `conversation runtime turn claimed` / `turn claim released`
- `TeamMcpRebuild`（成员被杀原因）
- `TeamDeleted` / `ConversationDeleted`（成员被杀原因）
- `Team removed`（删除完成）
- `team removal: member conversation delete failed; forcing a process kill`（删除失败兜底）
- `team removal: member runtime re-appeared during teardown; killing it`（删后 sweep 命中）
- `team teardown: member kills exceeded 3s`（kill 超时）
- `turn claim held: live background tasks outlive the prompt's Finish`（info，后台未排空）
- `turn claim released with live background tasks after the bounded wait (degraded)`（warn，30s 超时降级）
- `ACP send_message completed without visible output`（ACP 空回合，`source=empty_response`）
- `session-pump: backend event`（debug；切换模型后应看到 `event=ConfigChanged`，生产 info 级不可见）
- `antigravity: requested model is not one agy reported; falling back to agy's default`（warn，切到 agy 未上报模型时回退）
- `orphan agent process reap completed`（每轮回收统计 killed/pruned/kept）
- `reaped orphan agent process (identity-confirmed, no live task)`（孤儿已杀）
- `agent kill failed; task re-registered so the live process stays reachable` / `ACP kill did not confirm process exit`（kill 失败兜底）
- `REQ-026: message was not started and no lead exists to notify` / `...the stuck slot IS the lead; notice skipped`（超时通知被跳过）
- `slot_removed`（对账分类）

## 6. 测试与验收

- 单测/集成：`crates/aionui-team` 的 session/service/work_coordinator 测试；`aionui-app` 的团队 e2e。
- 人工验收：MT-? 待补（团队状态圆点见 BUG-050 的已验证结论；无独立团队 MT）。
- 2026-12-12 上游分析里团队类 B 级问题已入册 BUG-054–BUG-082，均未真机验证。

## 7. 代码地图

| 位置                                                                | 作用                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------ |
| `crates/aionui-team/src/service.rs`                                 | 团队创建/会话/成员/send_message                              |
| `crates/aionui-team/src/service.rs:880-956`                         | `remove_team`：成员锁 + 删除失败兜底 + 删后 sweep（BUG-059） |
| `crates/aionui-ai-agent/src/task_manager.rs:542-549`                | 会话删除钩子（kill `ConversationDeleted`）                   |
| `crates/aionui-team/src/event_loop.rs`                              | 取信、执行、状态切换                                         |
| `crates/aionui-team/src/scheduler/state.rs:8-20`                    | `set_status` + 广播                                          |
| `crates/aionui-team/src/events.rs:70-78`                            | `team.agentStatusChanged`                                    |
| `crates/aionui-app/src/router/team_conversation_adapters.rs:63-170` | run_agent_turn / try_steer_turn                              |
| `crates/aionui-conversation/src/service.rs:3980-4012`               | 团队 steer 落地                                              |
| `crates/aionui-team/src/service/spawn_support.rs:860-870,1283`      | 合成助手权限默认值                                           |
| `crates/aionui-team/src/work_coordinator/coordinator.rs:1546`       | `slot_removed` 分类                                          |
| `crates/aionui-team/src/provisioning.rs:560-567`                    | TeamMcpRebuild kill                                          |
| `crates/aionui-ai-agent/src/manager/process_registry.rs:148-225`    | agent 进程注册表 + 孤儿对账/身份门控回收（BUG-061）          |
| `crates/aionui-session/src/backend/antigravity/conn.rs:635-666`     | agy live model override / `effective_model()`（BUG-082）     |
| `crates/aionui-conversation/src/turn_orchestrator.rs:666-747`       | turn claim 释放前等后台排空（BUG-076）                       |
| `crates/aionui-db/src/repository/sqlite_team.rs:197-199`            | 邮箱并发事务（BUG-054）                                      |

## 8. 已知限制与未验证场景

- BUG-054（邮箱并发 database is locked）、BUG-055/056（渠道非文本，见 channel 文档）、BUG-057 及上游团队类其余项（BUG-059–BUG-082 中团队项，BUG-059/061/062/076/082 已修除外）均为 **open**，未修复。
- BUG-059 已修（`951a822f`，单测验证，真机待验）：删团队不再因并发 ensure 窗口、会话删除失败或删后重现的 runtime 留下孤儿；在飞 attach 最后窗口、sweep 对注册表可见性的依赖、3s kill 超时不重试仍属已知限制。
- 环境变量：成员运行期固定注入 5 个 `AIONUI_*` 变量（`types.rs:55-96`），CLI 契约不要求 `SLOT_ID/AGENT_ID`（`team_capabilities.rs:26`）；Hermes shell 缺变量若真机存在，按 BUG-065/#4267 的子进程继承问题跟踪。
- BUG-076 已修（`dac6543f`，direct-Session，单测验证，真机待验）：Finish 后等后台容器排空再释放 claim；legacy ACP/aionrs 无后台计数，对该路径不生效；30s 超时后仍会降级释放，6–23ms 空回合真机未复现。
- BUG-082 已修（`9a7b5f0e`，单测验证，真机待验）：agy 切模型在下一回合 spawn 生效；真机未复验，切到 agy 未上报的模型会回退默认，其它 backend 未审计。
- BUG-061 已修（`1558d9fc`，单测验证，真机待验）：空闲回收不再因 kill 失败丢失 task 记录，idle scanner 每轮回收身份匹配的孤儿进程；真实 30 分钟僵尸未端到端复现，身份缺失/为 0 时只 prune 不 kill，未注册进程不在回收范围。
- Codex 子线程归因等（BUG-071/072 等）仅上游描述，本地未复现。
- BUG-062 已修但真机未验：若会话状态停在脏 Running（后端崩溃未写 Finished），该会话的 ensure 对账会被跳过，需手动 restart 才能重建。
- 移除 slot 对账开关仍在 P5-237 实现中，开关名/默认值未定稿（待 P5-237 完成后核对）；代码里当前候选名与单测在 `feature_flags.rs:75-80`、`service.rs:4094` 附近，不代表已发布。
- BUG-159（P5-837 已实现，fixed 待验证 MT-135；需含本修复的 `2.2.2-fork.47` 新包待发，fork.46 及更早不含）：团队活动摘要会话中 `MessageList` 排序后调用 `pages/team/utils/teamTimelineGrouping.ts` `normalizeTimelineSenderGroups`，把相邻同 sender（`senderConversationId` 优先、`senderName` 回退，排除 `team_system`）teammate 文本之间夹着的合成 `turn_activity` 项移到同 sender 连续段之后；仅移动合成活动项，真实消息相对顺序不变，经典/非团队零影响。详见 `docs/fork/bugs/BUG-159.md`。
- BUG-158（P5-833 前端 AionUi `0392b1cac` + P5-832 后端 AionCore `09ad5a50`，fixed 待验证 MT-134；需含两提交的 `2.2.2-fork.47` 新包待发，fork.46 及更早不含）：前端 aionrs 默认模型留空（发送 `model: ''`，mapper 保留空串），`useTeamRunView.applySlotWork` 浅比较相同内容不换引用、`TeamPage` starting Set 稳定缓存、`TeamPermissionContext` value/port 稳定；`AionrsSendBox` 失败成员不自动 warmup/attach，仅手动「重试启动」单次 attach（防抖）；后端 `provisioning.rs:59-66,850-858,926-946` 对空/占位 model 经 `default_provider_model`（`spawn_support.rs:84-98,188-191`）解析为 enabled provider 真实模型并禁止 `provider_id` 回落后端字面量，无可用 provider/model 返回明确 `InvalidRequest` 不落坏会话，遗留占位 attach 提示移除重建（`:551-559`），非 aionrs 保持原行为。
- 团队页权限审批在网格视图不可见（上游 #4357，BUG-078），未修。
