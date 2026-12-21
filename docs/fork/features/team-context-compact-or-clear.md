# 团队成员会话压缩/清空/不动三选一咨询（REQ-034）

关联：REQ-034（见 [ISSUES.md](../ISSUES.md#req-034)，取代 REQ-033）。设计依据：P5-737 只读设计（`%TEMP%\p737\report.md`，2026-12-15）+ 用户 2026-12-15 拍板。**状态：partial（已实施 AionCore `c33fc8e9`，父 `638b1adb`，21 文件 +1356/−904，无 AI 签名；fork.40 真机日志级已验证 MT-123 步骤 1/2/3、不通知 Lead、旧 REQ-033 字符串 0；步骤 4–9 与 MT-124 未验证。另：**方向 A 咨询 prompt 调整已实施（AionCore `f6253bea`，2026-12-16，fork.42 起包含），P5-764 独立复核通过无阻断，待 MT-123 步骤 10 真机验证；版本口径「fork.42 起包含」**）**；代码事实与行号基于 `c33fc8e9` 提交对象（2026-12-15）。P5-741 静态复核 + 定向复跑通过（无阻断，`%TEMP%\p741\report.md`）。旧 REQ-033（`features/context-reset-advisory.md`，AionCore `638b1adb` 回合计数/Lead 通知）已 superseded，已在 `c33fc8e9` 中整体移除；fork.39 仍含旧实现，fork.40/新包起为 REQ-034 新实现。

## 1. 解决什么问题、用户如何感知

- 团队成员（非 Lead）会话上下文随任务推进累积，旧的 REQ-033「回合计数 15/25/35 + 通知 Lead」与真实占用脱节且需 Lead 手动清空。
- 现在复用现有「压缩咨询」机制：当团队成员会话上下文占用 ≥60%（未到 75%）时，软件在不可见回合中询问模型三选一——压缩、清空或不动；模型选清空则自动执行现有 team context reset 语义。用户可见效果：清空成功后该成员上下文用量下降、后续继续工作，可见历史/任务/未读保留；过程本身不产生可见消息。

## 2. 完整工作流程

1. **沿用触发与阈值**：与 [compaction-consult.md](./compaction-consult.md) 完全一致——60% 起咨询（`AIONUI_COMPACT_CONSULT_START_PERCENT`）、step 默认 0（`AIONUI_COMPACT_CONSULT_STEP_PERCENT`，每回合询问）、60s 超时（`AIONUI_COMPACT_CONSULT_TIMEOUT_SECS`）、开关 `AIONUI_COMPACT_CONSULT_ENABLED`、75% 强制压缩（`COMPACT_FORCE_PERCENT`，不可配，走 `compact_on_terminal`，不经过三选一）。
2. **范围资格**：仅「绑定团队 + 当前为非 Lead 团队成员（实时 roster 判定）+ 有 usage 的 ACP 会话」开放 CLEAR 选项。`belongs_to_team` 由 `conversation/session_context.rs:273,480`（`team.is_some()`）经 `factory/acp.rs:156` → `SessionBuildInputs.belongs_to_team` 传入；普通单会话 `belongs_to_team=false`，旧 prompt 字节不变、端口完全不调用（测试断言 offer_calls=0）。Lead、aionrs（无 SessionAgentTask pump/咨询）、antigravity（`factory/antigravity.rs:165-167` `team_context_reset_port: None`）不适用。
   - 资格不用 `conversation.extra.role` 静态判断（换 Leader 不更新 extra）：`team/service.rs:3203-3257` `context_reset_offer_for_conversation` 按 `lookup_team_binding_by_conversation` → user 校验 → `load_owned_team` → 当前 roster 找 `agent.conversation_id` → Lead 返回 false → `context_reset_capability_for_session(...).supported`（`response_builder.rs:86-141`）；查询错误/未绑定 fail-closed false。
3. **三选一 prompt**：`compact_policy.rs:52` `consult_prompt(percent, offer_clear)`：`offer_clear=false` 直接返回旧 `COMPACT_CONSULT_PROMPT`（测试断言字符串+字节一致）；`offer_clear=true` 含当前占用%与口径——**原口径（fork.40/fork.41）**：仍在推进任务/上下文有复用价值 → `[COMPACT_NOW]`；任务已结束/无复用价值 → `[CLEAR_NOW]`；不确定 → `NO_COMPACT`；`percent=None` 输出 `unknown`。**方向 A 调整（文档先行，待实施，见 §9）**：改为空闲/收尾优先 CLEAR——`[CLEAR_NOW]` if the current task is finished or there are no unfinished subtasks or pending follow-up, and this context is unlikely to be reused soon (prefer this for an idle team member session)，`[COMPACT_NOW]` only if in the middle of an active task or expect to continue the same work in this context soon。`session_agent.rs:1193-1206` 在派发前异步查询 offer，写入 `consult_offer_clear`（`session_agent.rs:229`）再 dispatch。
4. **不可见回合与过滤**：沿用现有咨询不可见回合（禁工具、不落库、帧抑制、超时/权限/工具取消、用户消息抢占、standalone 过滤）；`compact_policy.rs:42` `CLEAR_MARKER="[CLEAR_NOW]"`、`:218-219` `answers_clear_now` 仅独立行；`:254` `CompactMarkerFilter` 增 `clear_requested`，`:350-398` 共享 `[C` 前缀（COMPACT 优先）、跨 chunk/EOF、行内不触发，独立行两标记均剥离防泄漏。
5. **解析**：`session_agent.rs:528-612` `resolve_consult_on_terminal`：`compact = requested || answers_compact_now`；`clear_marker = clear_requested || answers_clear_now`；空非 error 终态保持 in-flight；先 `swap(false)` 取 `consult_offer_clear` 再清 in-flight/epoch；COMPACT 优先于 CLEAR，双标记 warn `compact consult: both COMPACT and CLEAR markers present; choosing COMPACT`；仅 `offer_clear && clear_marker` 返回 `Some(Decision::Clear)`（info `compact consult: model chose clear`，result=`clear_now`），否则 `None`；`offer_clear=false` 时 `[CLEAR_NOW]` 落入 no_answer 无动作；NO/超时/abort/抢占沿用现有处理。
6. **CLEAR 执行**：`session_agent.rs:3808-3841` `dispatch_team_context_auto_clear`：`consult_clear_dispatched.swap(true)` 一次性防重（下一轮 consult 派发 `:1191` 复位）；只克隆 port + user_id/conversation_id 进 `tokio::spawn`（不持 task/runtime Arc），先 `yield_now()`，再记 `team context auto clear requested` → 调 `reset_team_member_context` → Completed/Skipped/Err 日志；不重试、不排队、不写 mailbox、不唤醒/通知 Lead；deferred result 与 terminal 两路（`:4064-4112`、`:4743-4812`）均调用。
7. **清空语义**：`team/service.rs:3272-3296` `clear_agent_context_for_conversation` 经 binding/user/roster 找到 agent 后调 `clear_agent_context_inner`：复用全部能力/Busy/Removing/SessionStopped/Leader 检查、Pending、`kill_and_wait(TeamContextReset)`、`clear_context_anchor`（清 `acp_session.session_id` 与 `context_usage`）、NotApplied 恢复、角色提示重注、`attach_member_runtime_after_kill`、context_reset 投影。保留可见历史/任务/未读。
8. **旧 REQ-033 移除**：`git revert -n 638b1adb` + 解冲突完整删除旧计数/通知/`WorkSource::ContextResetAdvisory`/`AIONUI_TEAM_CONTEXT_ADVISORY_*` 与 13 条旧测试（`git grep` 旧标识 0 命中）；fork.39 旧实现不再维护，fork.39 不含新行为。

## 3. 配置项、默认值、优先级

复用 `AIONUI_COMPACT_CONSULT_*`（与 [compaction-consult.md](./compaction-consult.md) 相同，无新增配置）：

| 配置                                   | 默认 | 说明                                                        |
| -------------------------------------- | ---- | ----------------------------------------------------------- |
| `AIONUI_COMPACT_CONSULT_ENABLED`       | 开   | 显式关闭后永不咨询（三选一也不触发）                        |
| `AIONUI_COMPACT_CONSULT_START_PERCENT` | 60   | 咨询起点（团队成员同样适用）                                |
| `AIONUI_COMPACT_CONSULT_STEP_PERCENT`  | 0    | 上次询问后的最小涨幅；0 = 每回合询问                        |
| `AIONUI_COMPACT_CONSULT_TIMEOUT_SECS`  | 60   | 咨询回合超时                                                |
| 强制阈值                               | 75   | 代码常量 `COMPACT_FORCE_PERCENT`，不可配；≥75% 直接强制压缩 |

优先级：env > 默认值；每个任务创建时读取一次。旧 `AIONUI_TEAM_CONTEXT_ADVISORY_*` 已随 `c33fc8e9` 移除。

## 4. 失败与降级路径

- 咨询超时/工具调用/权限请求/用户消息抢占 → 沿用现有处理（不执行 CLEAR）。
- 模型回 `NO_COMPACT`/无明确回答 → 不动，仅记录；下回合仍 ≥60% 会再询问。
- 模型回 `[CLEAR_NOW]` 但 `offer_clear=false`（普通会话/Lead/aionrs/非 ACP）→ 无动作。
- 模型同时回两标记 → 按 COMPACT，warn。
- CLEAR 前提不满足（Busy/Removing/SessionStopped/Unsupported/LeaderNotTargetable/NotApplied/NotFound 等）→ bridge 映射 `Skipped{reason}`，`dispatch_team_context_auto_clear` 记 warn `team context auto clear skipped`，不重试不排队，不改 anchor/usage，不写 mailbox、不唤醒/通知 Lead。
- `TeamContextReset` kill：`kill()` 直接 `tokio::spawn(backend.terminate())`、`kill_and_wait()` 直接 `Box::pin(backend.terminate().await)`（不合成 Finish）；其它 reason 分支未改；测试 `team_context_reset_terminates_backend_with_residual_arc` 断言残留 Arc 下 terminate 计数=1。
- 端口未绑定/服务已释放 → offer false、reset Err `team service is not bound or has shut down`（fail-closed，不 offer）。
- 清空成功（Completed）后后续轮次在新上下文继续；step=0 下若再次 ≥60% 可能再次询问并再次 CLEAR（skip 后同样可能重问）。
- 自动清空不可逆、无二次确认（用户确认取舍）。

## 5. 可观测性（日志关键字，实际原文）

- `compact consult: model chose clear`（result=`clear_now`）
- warn `compact consult: both COMPACT and CLEAR markers present; choosing COMPACT`
- `compact consult: invisible turn dispatched` 增 `offer_clear` 字段
- `team context auto clear requested` / `team context auto clear completed`（info）
- warn `team context auto clear skipped`（reason：NotApplied/Busy/Removing/Unsupported/LeaderNotTargetable/SessionStopped/NotFound/availability 等）
- warn `team context auto clear failed`
- `team context auto clear skipped: duplicate dispatch/port unavailable`
- `session kill: team context reset is terminating the backend directly`
- 清空内部既有日志：`team member context reset requested/anchor cleared/completed`；日志不含 prompt/回复正文（仅 percent/source/reply_len）。

## 6. 测试与验收

- 新增测试：ai-agent 11 条（`compact_policy` 4 + `session_agent` 7）、`aionui-team` 3 条（实时 roster 含 change_leader 翻转、Busy/SessionStopped/Unsupported/Leader 拒绝、Completed 保留未读/清 anchor/重注 role prompt/投影 notice）、`aionui-app` 2 条 bridge（映射与未绑定 fail-closed）；旧 REQ-033 13 条测试删除。
- RED：ai-agent 定向 11 条 `FAILED. 4 passed; 7 failed; 1113 filtered`（`%TEMP%\p739\red_agent.log`）；team 3 条 `0 passed; 3 failed`（`red_team.log`）。
- GREEN：ai-agent 11 passed（1113 filtered，`green_agent_recheck.log`）；team 3 passed（595 filtered，`green_team_final.log`）；app 2 passed（89 filtered，`green_app.log`）；全 lib：ai-agent `1124 passed`、team lib `598 passed`（含集成合计 `872 passed / 0 failed`，6 ignored）、app lib `91 passed`；clippy 3 crate `-D warnings` exit 0、fmt exit 0、diff-check exit 0。
- 独立复核：P5-741 通过（无阻断，`%TEMP%\p741\report.md`）；复跑 11 ai-agent / 3 team / 2 app + team lib 598 + app lib 91、fmt/clippy、AionUi 定向 vitest 2 文件 22 passed、check-i18n exit 0。
- 人工验收：MT-123（pending；需含 AionCore `c33fc8e9` + AionUi `2019faf1e` 的新包；fork.40 起包含）；MT-122 已 superseded。

## 7. 代码地图（基于 `c33fc8e9`）

| 位置（AionCore）                                                                          | 作用                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `crates/aionui-ai-agent/src/compact_policy.rs:42,52,218-219,254,350-398`                  | `CLEAR_MARKER`、`consult_prompt(percent, offer_clear)`、`answers_clear_now`、多标记 `CompactMarkerFilter`                                                               |
| `crates/aionui-ai-agent/src/session_agent.rs:528-612`                                     | `resolve_consult_on_terminal`（COMPACT 优先、Clear 决策）                                                                                                               |
| `crates/aionui-ai-agent/src/session_agent.rs:1193-1206`                                   | 团队会话 offer 查询与 `consult_offer_clear`                                                                                                                             |
| `crates/aionui-ai-agent/src/session_agent.rs:3808-3841`                                   | `dispatch_team_context_auto_clear`（detached、一次性防重、日志）                                                                                                        |
| `crates/aionui-ai-agent/src/session_agent.rs:4064-4112,4743-4812`                         | 延迟 result / terminal 解析调用（清 latch、CLEAR dispatch）                                                                                                             |
| `crates/aionui-ai-agent/src/team_context_reset.rs:12-33`                                  | `TeamContextResetOutcome` / `TeamContextResetPort`（offer/reset）                                                                                                       |
| `crates/aionui-ai-agent/src/factory/{mod.rs:61-64,acp.rs:156-157,antigravity.rs:165-167}` | 端口注入；antigravity None                                                                                                                                              |
| `crates/aionui-app/src/team_context_reset_bridge.rs:15-26,66`                             | `TeamContextResetBridge`（`OnceLock<Weak<TeamSessionService>>`）与结果映射                                                                                              |
| `crates/aionui-app/src/services.rs:369-388`                                               | 构造 bridge 并注入 factory                                                                                                                                              |
| `crates/aionui-app/src/router/state.rs:991`                                               | `build_team_state` 创建 service 后 `bind(&service)`                                                                                                                     |
| `crates/aionui-team/src/service.rs:3203-3257`                                             | `context_reset_offer_for_conversation`（实时 roster 非 Lead + capability）                                                                                              |
| `crates/aionui-team/src/service.rs:3272-3296`                                             | `clear_agent_context_for_conversation` → `clear_agent_context_inner`                                                                                                    |
| `crates/aionui-team/src/test_utils.rs`                                                    | 移除 `mock_clear_anchor_not_applied`，补 `lookup_team_binding_by_conversation` 夹具                                                                                     |
| 旧 REQ-033 文件                                                                           | `event_loop.rs`、`scheduler/mod.rs`、`scheduler/state.rs`、`scheduler/agent_lifecycle.rs`、`session.rs`、`work_source.rs`、`service.rs`、`test_utils.rs` 中旧实现已删除 |

## 8. 已知限制与未验证（含 P5-741 低项，本批未修，记录待后续）

- 不新增配置、不做前端 UI、不强制自动清空；只有模型在咨询中选 CLEAR 才执行。
- 仅非 Lead 团队成员 ACP（有 usage）；Lead 自身/aionrs/antigravity/普通单会话不适用。
- **offer 仅按 `capability.supported`（历史，P5-1045 已收紧）**：`supported=true` 也覆盖 SessionStopped/Dormant/Busy，故这些场景仍会 offer CLEAR，实际 reset 由 inner 拒绝并映射 `Skipped{reason}` 仅 warn（无数据变更，但 offer 前提宽于可立即清空）。**2026-12-21 P5-1045（AionCore `a60b2a26`）已收紧**：`team/service.rs:3274` `context_reset_offer_for_conversation` 改为 `capability.supported && capability.availability == TeamContextResetAvailability::Ready`（SessionStopped/Dormant/Busy/Removing/LeaderNotTargetable 不再 offer CLEAR；实际 clear 拒绝逻辑不变）；测试新增 `context_reset_offer_requires_ready_availability` + 既有 `context_reset_offer_uses_live_roster_and_excludes_lead_and_non_team` 适配；单测已过（批次 B1，test2.log 5082 passed 0 failed）；未真机 MT-123。
- **step=0 下 skip 后下一回合仍 ≥60% 可能再次询问并再次尝试 CLEAR**。
- **端口异步查询扩宽既有 `consult_in_flight && epoch==0` 抑制窗口**（`session_agent.rs:1188-1206` 在置 in-flight 后新增异步查询；窗口内到达的其它帧会被 `consult_turn = consult_in_flight && (epoch==0 || gen==epoch)` 视作 consult_turn 抑制；本地查询毫秒级，未做并发/压力测试，推断风险）。
- `TeamContextReset` 直接 terminate 不合成 Finish（旧实现 Drop 驱动也不 emit Finish，无新增缺 Finish 回归；真实 CLI terminate 时序/幂等未真机验证）。
- 模型对三选一格式遵从率、claude usage 晚一拍导致百分比滞后、真实 CLI terminate、真实 i18next 复数未验证；`session_agent.rs:1005-1006` 重复 `#[allow(clippy::too_many_arguments)]` 仅冗余（clippy 通过）。
- `SessionBuildInputs` 转发 `belongs_to_team`/port（antigravity 为 None）；未真机验证 MT-123。
- 未真机验证（MT-123）；P5-741 未重跑 ai-agent 全 lib 1124（采用 p739 日志并与定向计数交叉核对）。

## 9. 方向 A：咨询 prompt 改为空闲/收尾优先 CLEAR（已实施，2026-12-16；P5-762 文档先行 → P5-763 实施 → P5-764 复核）

- **状态**：**已实施（AionCore `f6253bea`，父 `7a88b691`，`crates/aionui-ai-agent/src/compact_policy.rs` 1 文件 +40/−2，无 AI 签名；fork.42 起包含）**；P5-764 独立复核通过无阻断（`%TEMP%\verify-req034-prompt-a\report.md`）；待 MT-123 步骤 10 真机验证。版本口径：**fork.42 起包含，待 MT-123 步骤 10 真机**。
- **变更原因（真机观察）**：fork.40 真机日志（`2026-12-15.aioncore.log` 与 `2026-12-16.aioncore.log`）中三次 `offer_clear=true` 咨询：13:10:41Z conv `8bc0fec8` `model approved compaction` result=compact_now；13:29:18Z conv `84c6f3c8` `model chose clear` result=clear_now；16:01:53Z conv `286b0cfb` `model approved compaction` result=compact_now（2/3 选 COMPACT、1/3 选 CLEAR）。模型整体偏 COMPACT，用户在需要空闲/收尾成员释放上下文时未得到 CLEAR，因此决定将 prompt 调整为方向 A（空闲/收尾优先 CLEAR）。
- **新 prompt（`offer_clear=true` 分支定稿，`{occupancy}` 保持原逻辑 `percent%` 或 `unknown`）**：

```text
Context compaction check. Current context occupancy is {occupancy}. Reply with exactly one line and nothing else: [CLEAR_NOW] if the current task is finished or there are no unfinished subtasks or pending follow-up, and this context is unlikely to be reused soon (prefer this for an idle team member session), [COMPACT_NOW] only if you are in the middle of an active task or expect to continue the same work in this context soon, or NO_COMPACT if you are not sure. Do not call any tools. Do not explain your answer.
```

- **与原口径差异**：CLEAR 条件放宽为「任务已结束或无未完成子任务/待跟进且上下文 unlikely to be reused soon」，并显式排在首位、加 `prefer this for an idle team member session` 引导；COMPACT 收窄为「only if 正在进行任务或预期很快继续同一工作」；NO_COMPACT 仍为不确定兜底。
- **保持不变**：`offer_clear=false`（普通单会话/Lead/aionrs 等）仍逐字节返回 `COMPACT_CONSULT_PROMPT`；标记解析/过滤（`[CLEAR_NOW]`/`[COMPACT_NOW]` 独立行、COMPACT 优先、双标记 warn、NO/超时/抢占）、阈值（60%/75%/step 0/60s）、不可见回合、CLEAR 自动清空语义与不通知 Lead、日志关键字均不变。
- **影响面**：仅非 Lead 团队成员 ACP 会话且 `offer_clear=true` 分支；代码改动实际仅 AionCore `crates/aionui-ai-agent/src/compact_policy.rs` 的 `consult_prompt(None/Some, true)` 文案及其单测（已同步更新并新增方向 A 精确断言；`offer_clear=false` 字节一致断言保留）；无 AionUi 前端/i18n/DB 改动。
- **验收**：后端单测先红后绿 + 独立复核 + 新包 + MT-123 补充验收点（见 MANUAL-TESTS MT-123）；真机观察模型是否更倾向在空闲/收尾时选 CLEAR（未验证前不得写成已验证）。

### 9.1 实施与复核记录（2026-12-16，P5-763/P5-764/P5-765）

- **提交**：AionCore `f6253bea feat(agent): prefer CLEAR for idle team members in compaction consult prompt (REQ-034)`（父 `7a88b691`，1 文件 `crates/aionui-ai-agent/src/compact_policy.rs` +40/−2，无 AI 签名）。
- **实现**：`consult_prompt` 的 `offer_clear=true` 分支文案改为 §9 定稿（`percent` → `{n}%`、`None` → `unknown` 逻辑不变）；`offer_clear=false` 仍直接返回 `COMPACT_CONSULT_PROMPT` 字节不变；标记解析/过滤、`session_agent` 解析、阈值、日志关键字、CLEAR 执行均未触碰；无 AionUi 代码/i18n/DB 改动。
- **单测**：`compact_policy.rs` 保留原有 legacy 字节断言并新增方向 A 精确全串断言（72%/unknown）、`CLEAR` 排在 `COMPACT` 前、旧 team 措辞负向、team ≠ legacy。实施 RED（`%TEMP%\p763\red_prompt.log`：`0 passed; 1 failed`）→ GREEN。
- **复核 P5-764 通过无阻断**（`%TEMP%\verify-req034-prompt-a\report.md`）：新文案与 §9 定稿逐字符一致（515 chars，72% 与 unknown 均一致、无隐藏换行/双空格）；legacy 字节断言保留；diff 仅 `compact_policy.rs`；自跑 `compact_policy` 26 passed、`consult` 22 passed、`team_member_consult` 1 passed；`cargo clippy -p aionui-ai-agent --all-targets -- -D warnings` exit 0、`cargo fmt --all -- --check` exit 0、`git diff --check` exit 0。
- **未验证**：真机模型在新 prompt 下是否更倾向选 `[CLEAR_NOW]` 未验证（需 MT-123 步骤 10，fork.42 起包含）；未跑全 workspace 门禁（仅定向 lib/clippy/fmt）；AionUi 侧无代码改动。
