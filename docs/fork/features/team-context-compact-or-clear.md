# 团队成员会话压缩/清空/不动三选一咨询（REQ-034）

关联：REQ-034（见 [ISSUES.md](../ISSUES.md#req-034)，取代 REQ-033）。设计依据：P5-737 只读设计（`%TEMP%\p737\report.md`，2026-12-15）+ 用户 2026-12-15 拍板。**状态：fixing（文档先行，P5-738），实现尚未开始**；代码位置、端口命名与日志原文为设计候选，实施后回写。旧 REQ-033（`features/context-reset-advisory.md`，AionCore `638b1adb` 回合计数/Lead 通知）已标 superseded，将在本需求实施中移除。

## 1. 解决什么问题、用户如何感知

- 团队成员（非 Lead）会话上下文随任务推进累积，旧的 REQ-033「回合计数 15/25/35 + 通知 Lead」与真实占用脱节且需 Lead 手动清空。
- 现在复用现有「压缩咨询」机制：当团队成员会话上下文占用 ≥60%（未到 75%）时，软件在不可见回合中询问模型三选一——压缩、清空或不动；模型选清空则自动执行现有 team context reset 语义。用户可见效果：清空成功后该成员上下文用量下降、后续继续工作，可见历史/任务/未读保留；过程本身不产生可见消息。

## 2. 完整工作流程（方案，待实施）

1. **沿用触发与阈值**：与 [compaction-consult.md](./compaction-consult.md) 完全一致——60% 起咨询（`AIONUI_COMPACT_CONSULT_START_PERCENT`）、step 默认 0（`AIONUI_COMPACT_CONSULT_STEP_PERCENT`，每回合询问）、60s 超时（`AIONUI_COMPACT_CONSULT_TIMEOUT_SECS`）、开关 `AIONUI_COMPACT_CONSULT_ENABLED`、75% 强制压缩（`COMPACT_FORCE_PERCENT`，不可配）。≥75% 走 force 路径，不进入三选一。
2. **范围资格**：仅「绑定团队 + 当前为非 Lead 团队成员（实时 roster 判定）+ 有 usage 的 ACP 会话」开放 CLEAR 选项。普通单会话保持旧 `COMPACT_CONSULT_PROMPT`（字节不变）；Lead 自身、aionrs（无 SessionAgentTask pump/咨询）、antigravity 等非 ACP（不支持清空）不适用；`offer_clear=false` 时旧行为不变。
   - 资格不能用 `conversation.extra.role` 静态判断：换 Leader 不更新 extra（`change_leader` `team/service.rs:1266-1414`），必须按实时 roster 查当前 role 与 `supports_context_reset`（P5-737 设计）。
3. **三选一 prompt**：含当前占用百分比与决策口径——仍在推进任务/上下文有复用价值 → `[COMPACT_NOW]`；任务已结束或上下文无复用价值 → `[CLEAR_NOW]`；不确定 → `NO_COMPACT`。
4. **不可见回合**：沿用现有咨询不可见回合（禁工具、不落库、帧抑制、超时/权限/工具取消、用户消息抢占、standalone 过滤）；标记过滤器扩为多标记，`[COMPACT_NOW]`/`[CLEAR_NOW]` 均从转发文本剥离、不泄漏给前端/会话流。
5. **解析**：`offer_clear=false` 时 `[CLEAR_NOW]` 视为未知→无动作；`offer_clear=true` 时先判 COMPACT（保守，避免不可逆清空）再判 CLEAR；双标记同现按 COMPACT 并 warn；NO/空终态/超时/abort/抢占沿用现有处理。
6. **CLEAR 执行**：pump 内只产生决策（清 consult latch），由 detached 任务调用端口执行，避免阻塞或自毁时序（设计推断，待实施验证）。自动执行现有 team context reset 语义：清 resume anchor（`acp_session.session_id`）与 `context_usage`、保留可见历史/任务/未读、重建 runtime、重注角色提示、投影 context reset 系统提示；**不额外唤醒/通知 Lead**。
7. **前提不满足**：成员忙/有排队/会话停止/不支持/目标为 Lead 等现有拒绝条件 → 跳过并记 warn，不重试、不排队、不通知 Lead。
8. **旧 REQ-033 移除**：删除 `638b1adb` 的回合计数、`notify_leader_context_reset_advisory`、`WorkSource::ContextResetAdvisory`、`AIONUI_TEAM_CONTEXT_ADVISORY_TURNS/_STEP` 与对应测试（fork.39 旧实现不再维护，新行为需含新提交的新包；fork.39 不含）。

## 3. 配置项、默认值、优先级

复用 `AIONUI_COMPACT_CONSULT_*`（与 [compaction-consult.md](./compaction-consult.md) 相同，无新增配置）：

| 配置                                   | 默认 | 说明                                                        |
| -------------------------------------- | ---- | ----------------------------------------------------------- |
| `AIONUI_COMPACT_CONSULT_ENABLED`       | 开   | 显式关闭后永不咨询（三选一也不触发）                        |
| `AIONUI_COMPACT_CONSULT_START_PERCENT` | 60   | 咨询起点（团队成员同样适用）                                |
| `AIONUI_COMPACT_CONSULT_STEP_PERCENT`  | 0    | 上次询问后的最小涨幅；0 = 每回合询问                        |
| `AIONUI_COMPACT_CONSULT_TIMEOUT_SECS`  | 60   | 咨询回合超时                                                |
| 强制阈值                               | 75   | 代码常量 `COMPACT_FORCE_PERCENT`，不可配；≥75% 直接强制压缩 |

优先级：env > 默认值；每个任务创建时读取一次。旧 `AIONUI_TEAM_CONTEXT_ADVISORY_*` 不再存在。

## 4. 失败与降级路径（设计，待实施验证）

- 咨询超时/工具调用/权限请求/用户消息抢占 → 沿用现有处理（不执行 CLEAR）。
- 模型回 `NO_COMPACT`/无明确回答 → 不动，仅记录；下回合仍 ≥60% 会再询问。
- 模型回 `[CLEAR_NOW]` 但 `offer_clear=false`（普通会话/Lead/aionrs/非 ACP）→ 无动作。
- 模型同时回两标记 → 按 COMPACT，warn。
- CLEAR 前提不满足（Busy/SessionStopped/Unsupported/LeaderNotTargetable/NotApplied/Removing 等）→ 只记 warn，不重试不排队；不写 mailbox、不唤醒/通知 Lead。
- CLEAR 执行后清空语义与手动 `team_clear_agent_context` 一致；清空成功（Completed）后后续轮次按新上下文继续计占用；step=0 下若再次 ≥60% 可能再次询问并再次 CLEAR（已知行为，待实施评估去抖）。
- 清空自动执行不可逆、无二次确认（用户已确认取舍）；detached 执行与旧 task Drop/新 runtime attach 的竞态、旧 CLI 退出时序待实施/真机验证。

## 5. 可观测性（日志关键字，候选，待实施回写确认）

- info `team consult: model chose clear`（或 `team context auto clear requested`，实施时定）
- info `team context auto clear completed`
- warn `team context auto clear skipped`（reason=Busy/SessionStopped/NotApplied/Unsupported/LeaderNotTargetable 等）
- warn `team context auto clear failed`
- 既有咨询日志沿用：`compact consult: scheduling invisible consultation turn`、`compact consult: invisible turn dispatched`、`compact consult: model approved compaction` / `model declined` / `no clear answer`、`model approved compaction`
- 日志不得包含 prompt/回复正文。

## 6. 测试与验收（实施时 RED→GREEN）

- `compact_policy`：三选一 prompt 含占用%与口径、普通会话旧 prompt 字节不变；`[CLEAR_NOW]` 独立行解析；filter 剥两标记/跨 chunk/行内不触发/双标记；offer=false+CLEAR 无动作；双标记按 COMPACT；75% force 回归不变。
- `session_agent`：合格成员派发三选一 prompt；CLEAR 端到端触发端口 reset 恰一次；端口 Err/NotApplied/跳过只 warn 不重试；普通会话/Lead/aionrs/非 ACP prompt 旧常量且 CLEAR 被忽略；前端订阅者收不到 consult/CLEAR 帧。
- `aionui-team`/`app`：Busy（active/queued）/SessionStopped/Unsupported/LeaderNotTargetable 拒绝且不改 anchor/usage；Completed 语义（anchor+usage 清、历史/任务/未读保留、角色提示重注、投影 context reset 提示）；换 Lead 后资格随实时 roster 翻转；旧 REQ-033 实现与测试全部删除。
- 人工验收：MT-123（需含新提交的新包；fork.39 不含）；MT-122 已 superseded。

## 7. 代码地图（设计候选，待实施回写）

| 位置                                           | 作用（计划）                                                                                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `crates/aionui-ai-agent/src/compact_policy.rs` | `CLEAR_MARKER`/`answers_clear_now`/三选一 prompt/多标记 filter/解析优先级                                                                                                 |
| `crates/aionui-ai-agent/src/session_agent.rs`  | 资格标志、咨询派发与 CLEAR 决策、detached 端口调用、帧抑制                                                                                                                |
| `crates/aionui-ai-agent/src/...`（新端口模块） | `TeamContextResetPort`（offer/clear）注入 `SessionBuildInputs`                                                                                                            |
| `crates/aionui-app/...`（延迟绑定桥）          | `OnceLock<Weak<TeamSessionService>>` → 按会话查 roster/能力与清空                                                                                                         |
| `crates/aionui-team/src/service.rs`            | 按 conversation 查询/清空入口，复用 `clear_agent_context_inner` 与 capability 检查                                                                                        |
| 旧 REQ-033 文件                                | `event_loop.rs`、`scheduler/mod.rs`、`scheduler/state.rs`、`scheduler/agent_lifecycle.rs`、`session.rs`、`work_source.rs`、`service.rs`、`test_utils.rs` 中旧实现全部删除 |

具体行号与端口命名为设计候选（基于 P5-737 与 `638b1adb`），实施后回写。

## 8. 已知限制与未验证

- 不新增配置、不做前端 UI、不强制自动清空；只有模型在咨询中选 CLEAR 才执行。
- 仅非 Lead 团队成员 ACP（有 usage）；Lead 自身/aionrs/antigravity/普通单会话不适用。
- 自动清空不可逆、无二次确认（用户确认取舍）；前提不满足跳过不重试；step=0 可能重复询问/尝试。
- 模型对三选一格式的遵从率、claude usage 晚到导致百分比滞后、detached 执行与旧 task 生命周期竞态、`TeamContextReset` 下旧 CLI 退出时序均未验证。
- 未真机验证（MT-123）；实现未开始，代码/日志/端口名待回写。
