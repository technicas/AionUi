# 子代理任务编排改进（aionrs A/B/C/B2）与团队角色提示（AionCore）

关联：REQ-055（Phase 2 2A solo Goal 同期批次）、[team-autonomy.md](./team-autonomy.md)、MT-202、P5-1187/1188/1196/1197/1207/1212、P5-1180/1184（来源报告，上游侦察 P5-1210 清查改写）；aionrs v0.2.26（`96786fd`，tag `v0.2.26`）；AionCore `81185c87`、`752c7631`、`a4d75f73`。**状态：fixed（待验证；aionrs 提交 `4ed7829`/`96c9315`/`11afc5f`/`9e0fe77`/`36f0fd7`/`ca7f4c2`/`96786fd`，tag `v0.2.26`=`96786fd` 已推；AionCore `81185c87`/`752c7631`/`a4d75f73` 已 push（`945ecda1..a4d75f73`，全量门禁 10910 passed / 53 skipped），`Cargo.lock` 已钉 `v0.2.26#96786fd`；`2.2.2-fork.71` 起包含/可验；未真机，MT-202 pending；**fork.72 追加子代理审批 A+小修（§5）：AionCore `fd0f2d98`/`bf6a3694`/`89f21049` + aionrs v0.2.27（`759bdec`）+ AionUi `6a1180b5f`/`f0a00fd8d`/`34fdf4c1c`，`2.2.2-fork.72` 起包含，MT-203 pending）**）。

## 1. 机制与默认值

### 1.1 A｜委派与验证提示（aionrs `4ed7829`）

- 系统提示按工具策略拼接两个新段落（`crates/aion-agent/src/context.rs`）：**委派指引**（仅当 tool policy 允许 `Spawn` 时加入；只委派独立可并行的工作、简报需自包含、复用/续用已有子代理而非重复新建）；**验证门**（仅当具备写文件或执行命令工具时加入；非平凡改动需独立验证——新开子代理做聚焦验证或显式独立检查，自审不算验证；记录实际命令与结果，失败必须修复重跑）。
- `Spawn` 工具描述同步强化（`spawn_tool.rs`）：先自行分析再委派、简报含目标/路径行号/约束；提示可续用已有子代理（SendMessage/ResumeAgent）。
- 测试：`context_test.rs`、`spawn_tool_test.rs` 覆盖加入/省略条件与段落内容。

### 1.2 B｜后台命令完成通知回注（aionrs `96c9315`）

- 后台 `ExecCommand`（`run_in_background=true`）任务到达终态（completed/failed/killed）时，向与子代理通知**同一队列**投递通知（`FanoutBackgroundObserver` 同时扇出 host output sink 与 notifier 队列）；队列上限 16 条、单条 4 KiB 上限、按任务确认去重。
- 通知内容只含 task id、状态、退出码、输出文件路径、耗时，**不含输出正文**（正文用 `BashOutput` 读取）。
- 注入时机：run start 与 turn boundary（与子代理通知一致）；`BashOutput`、`KillShell`、`ListBackgroundTasks` 在返回终态任务时确认该任务，避免重复通知；`ExecCommand`/`BashOutput`/`KillShell`/`ListBackgroundTasks` 工具描述更新为提示模型无需轮询。
- 配置：`[subagent] notify_background_tasks` 默认 **true**（`aionui-config/src/subagent.rs:74-75`）；设为 false 只关闭后台命令通知，host `background_task_update` 事件保持。
- 测试：`notifier_test.rs`、`background_observer_test.rs`、`engine_test.rs`、`bootstrap_test.rs`、`subagent_test.rs`。

### 1.3 C｜子代理审批通道（aionrs `11afc5f`）

- 不再对子代理引擎强制 `auto_approve`：父运行时的审批管理器与协议 writer 组成 `SubagentApprovalChannel`，经运行期可更新的 `SubagentApprovalHandle` 共享给 spawner；子引擎走正常审批流（`PermissionRequest` hooks 优先），`ToolRequest` 描述前缀 `[subagent <name>]` 标明来源（`subagent/approval.rs`）。
- 配置（`aion-config/src/subagent.rs`）：
  - `[subagent] approval_channel`：`inherit`（默认，冒泡到父审批通道）| `auto_approve`（旧行为，全部自动批准）。
  - `[subagent] approval_fallback`：`auto_approve`（默认，无父通道时保持 CLI 兼容）| `deny`（fail-closed，立即拒绝 + 丢弃 emitter）。
- 取消/中断清理：审批等待 future 被 drop（子代理被中断或后台子代理关闭）时移除待审批请求并发出 `ToolCancelled`。
- 保留：`denied_subagent_tools` 与显式审批 ExecCommand 的移除逻辑不变。
- 测试：`spawner_test.rs`、`bootstrap_test.rs`、`engine_test.rs`、`approval_test.rs`（inherit 批准/拒绝、hook 拒绝、deny 兜底、旧 auto_approve、pending 审批取消、来源标签）。

### 1.4 B2｜BashOutput 等待 600s + 可取消（aionrs `9e0fe77`）

- `MAX_WAIT_MS` 由 30_000 提升为 **600_000**（0–600000 毫秒）；新增 `CancelWait` 能力（`aion-tools/src/tool.rs`）与 `BackgroundTaskManager::read_with_cancel`：轮询等待可被取消立即唤醒，最长不超过请求超时；输出到达、任务终态或取消均提前返回当前快照/输出。
- `orchestration.rs` / `engine.rs` 接线取消信号；工具描述同步 0–600000 与「wait 可提前结束」。
- 测试：`background_test.rs`、`background_tools.rs` 对应测试、`engine_test.rs`。

### 1.5 AionCore 提示与红线（`81185c87`、`752c7631`）

- `crates/aionui-team-prompts/src/role_prompt.rs`（+103/−11）：Lead 提示补强任务拆分/派活（含 owner 自动唤醒）、结果综合与核对（先读证据再下一步）、**Verification Gate**（非平凡改动——3+ 文件/公开 API 或协议/配置基础设施/数据迁移——需独立验证，命令证据，失败必须修复重跑，不接受跳过/部分验证；平凡单文件/纯查询免）；Teammate 提示补 **Self-claim check**（无显式 assignment 时按最低 task id 领取一个 pending 无阻塞任务、`team_task_update` 设 owner+in_progress 后复读确认）与 **Verification Before Reporting**（汇报前跑检查/独立复核并附命令与结果）。
- `752c7631`：AionCore `AGENTS.md` 增 1 行专有/解包源码红线（与 AionUi AGENTS.md 第 20 条、aionrs `36f0fd7` 对齐）。详见 `docs/fork/README.md` 维护约定。
- 测试：`role_prompt.rs` 内单测。

## 2. 配置项

| 配置键 / 参数                        | 默认              | 取值                       | 说明                                                                                              |
| ------------------------------------ | ----------------- | -------------------------- | ------------------------------------------------------------------------------------------------- |
| `[subagent] notify_background_tasks` | `true`            | true / false               | 后台 ExecCommand 终态是否入队通知（`aion-config/src/subagent.rs`；`docs/advanced.md`）            |
| `[subagent] approval_channel`        | `inherit`         | `inherit` / `auto_approve` | 子代理审批是否冒泡父通道（无父通道时走 fallback）                                                 |
| `[subagent] approval_fallback`       | `auto_approve`    | `auto_approve` / `deny`    | 无父审批通道时的行为（CLI 兼容 / fail-closed）                                                    |
| `BashOutput.wait` 最大值             | —                 | 0–600000 ms                | 原 0–30000；可被取消提前唤醒                                                                      |
| Goal / 团队预算                      | 50 轮 / 4h / 3 次 | —                          | 本批相关但属 REQ-055（见 [team-autonomy.md](./team-autonomy.md)、[solo-goal.md](./solo-goal.md)） |

## 3. 代码地图

| 层                      | 位置                                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| aionrs 提示（A）        | `crates/aion-agent/src/context.rs`（`delegation_guidance`/`verification_guidance` 与缓存）、`spawn_tool.rs`；测试 `context_test.rs`、`spawn_tool_test.rs`                                                                                   |
| aionrs 后台通知（B）    | `crates/aion-agent/src/output/background_observer.rs`（Fanout）、`subagent/notifier.rs`、`bootstrap.rs`、`engine.rs`；`aion-tools/src/{exec_command.rs,background_tools.rs}`；`aion-config/src/{subagent.rs,config.rs}`；`docs/advanced.md` |
| aionrs 审批通道（C）    | `crates/aion-agent/src/subagent/approval.rs`、`spawner.rs`、`engine.rs`、`orchestration.rs`、`bootstrap.rs`；`aion-config/src/subagent.rs`                                                                                                  |
| aionrs 可取消等待（B2） | `crates/aion-tools/src/{background.rs,background_tools.rs,tool.rs}`、`crates/aion-agent/src/{cancel.rs,orchestration.rs,engine.rs}`                                                                                                         |
| aionrs 版本/红线        | `96786fd`（v0.2.26 tag，含 `ca7f4c2` 版本提交）、`36f0fd7`（AGENTS.md 红线 17 行）                                                                                                                                                          |
| AionCore 提示/红线      | `crates/aionui-team-prompts/src/role_prompt.rs`（`81185c87`）、`AGENTS.md`（`752c7631`）                                                                                                                                                    |
| 依赖现状                | AionCore `Cargo.toml`/`Cargo.lock` 已锁 aionrs `v0.2.26`（`96786fd`），`a4d75f73` 已 push（`945ecda1..a4d75f73`）                                                                                                                           |

## 4. 已知限制与未验证

- **已随包生效（`2.2.2-fork.71` 起）**：AionCore `a4d75f73` 已升级 aionrs 至 `v0.2.26`（`Cargo.lock` 钉 `v0.2.26#96786fd`，已 push `945ecda1..a4d75f73`），本批 aionrs 能力（B/B2/C 及 A 的 prompt 段落）随 `2.2.2-fork.71` 生效；AionCore `81185c87` 提示改动同包生效。
- aionrs v0.2.26 tag = `96786fd`（含 `ca7f4c2` 版本提交 + `96786fd` 测试修复）；tag 与 `maintain/v2.2.x` 已推 origin（ls-remote 一致）；AionCore `a4d75f73` 已升级并 push。
- 未真机：后台命令完成通知的实际注入（run start / turn boundary）、`notify_background_tasks=false` 行为、ack 去重、子代理审批冒泡（含 host 确认 UI 显示 `[subagent <name>]`）、无通道 fallback auto_approve/deny、取消清理 `ToolCancelled`、BashOutput 600s 长等待与取消唤醒、Lead/Teammate 提示在真实任务中的效果（自认领/验证门/综合）均未验证。
- 未复跑 aionrs/AionCore 测试（本回写仅核对 `git show --stat`/diff 与配置/测试名）。
- 验收：见 [MANUAL-TESTS.md](../MANUAL-TESTS.md) MT-202（`2.2.2-fork.71` 起可验；pending）。

## 5. 子代理审批 A+小修（P5-1236/1237/1238/1239/1242/1246/1247/1249/1250，fork.72 起）

- 背景：P5-1233 只读验证（`2026-12-24-p1233-subagent-approval-host-verification.md`）列出方案 A 4 缺口——后台子代理跨回合审批卡被 `card_refresh_only` watcher 丢弃、中断/关闭留悬空卡（ToolCancelled 不广播 remove）、`call_id` 冲突覆盖 oneshot 致子代理 Quit、无结构化子代理标识；设计 P5-1236（`2026-12-24-p1236-subagent-approval-a-plus-design.md`）选 A+小修；P5-1240 出稿、P5-1246 验收（P0=0/P1=0/P2=3）。
- 提交：AionCore 本地 `fd0f2d98` `fix(approval): surface subagent permission cards and broadcast confirmation.remove`（10 文件 +732/−39）+ `bf6a3694` `chore(deps): bump aionrs crates to v0.2.27`（2 文件 +29/−29）+ `89f21049` `fix(approval): emit ConfirmationRemoved from one write critical section`（2 文件 +201/−15，P5-1249 写锁加固；ahead 4 `09318970..89f21049`，待 P5-1252 门禁/push）；aionrs `56d3e98`（P5-1239，5 文件 +392/−13）随 v0.2.27（tag `v0.2.27`=`759bdec`，含 `05c22a2` P5-1228 测试瘦身 + 测试硬化 `04e60a4`/`09b0890`/`759bded`）；AionUi 本地 `6a1180b5f`（P5-1238，5 文件 +180/−6）+ `f0a00fd8d`（P5-1242，22 文件 +375/−7）+ `34fdf4c1c`（P5-1250，2 文件 +62/−4）。**`2.2.2-fork.72` 起包含/可验，fork.71 及更早不含；未真机，MT-203 pending**。

### 5.1 跨回合审批卡实时到达（P0-1）

- AionCore `background_stream.rs:298-329`：`card_refresh_only` 分支对 `AcpPermission` 采用与 `WorkflowProgress` 相同 gating（`!claimed || draining`）→ `forward_out_of_turn_frame`（`:588-607`：`message.stream` `msg_id:"", turn_id:""`，不造 orphan turn、不落库、不发 `turn.completed`）；claimed 且非 draining 由回合 relay 独占（不双发）；`ConfirmationRemoved` 同 gating（§5.2）。
- AionUi `useAionrsMessage.ts:433-451`：`outOfTurn = !message.msg_id`，回合外只 merge 权限卡（`type:'permission'`）不置 `streamRunning`/不清 `turnFinishedRef`；回合内有 `msg_id` 行为不变。测试 `tests/unit/renderer/useAionrsMessage.dom.test.ts:581-644`。
- 侧栏 waiting 对齐：`useConversationListSync.ts:611-619` 在 `confirmation.remove` 同时按 `event.id` 与 `event.call_id` unmark（`permission` 帧按 `call_id` 标记 `:148-166,477-483`）；`ipcBridge.ts:628` `confirmation.remove` 类型加可选 `call_id`；新增测试 `tests/unit/conversation/runtime/conversationListSyncConfirmationRemove.dom.test.ts`。

### 5.2 取消/停止移除卡片（P0-2）

- 内部事件：`crates/aionui-ai-agent/src/protocol/events/mod.rs:156-162,333-343` 新增 `AgentStreamEvent::ConfirmationRemoved(ConfirmationRemovedData{id, call_id})`（internal-only，不进 WS、不落库）。
- 消费/不泄漏：`stream_relay.rs:598` observe 豁免，`:1079-1084` 显式 arm 只广播 `confirmation.remove`（不 `forward_to_websocket`；主 match `_ => forward_to_websocket` 之前已显式匹配），`:1468-1479` 广播 payload；`aionui-channel/src/message_service.rs:398-402` 归 `None`；通用 watcher `background_stream.rs:336-393` `_ => {}`（且 aionrs watcher 恒 `card_refresh_only`）。
- 发送方（单 owner）：sink `ToolCancelled`（`backend_protocol_sink.rs:268-299`）在同一写锁内 `retain`，仅实际移除的普通 permission（`questions/plan/elicitation` 均无且 action 非 `AskUserQuestion/PlanApproval/Elicitation`）发 `ConfirmationRemoved`，随后 `ToolCall(cancelled)`；`request_stop`（`manager/aionrs/agent.rs:760-798`，经 `89f21049` 加固）在**同一 `confirmations.write()` 临界区**收集普通 permission 并 `clear()`，只对本次实际清除项发 `ConfirmationRemoved`；ask/plan/elicitation 仍只走各自 `*Resolved`（不双发）。
- payload 与前端：`{user_id, conversation_id, id: conf.id, call_id?}`（`service.confirm` `service.rs:3963-3972` 同形并带 `call_id`；watcher `background_stream.rs:615-624`；relay `:1468-1479`）；`usePendingConfirmationsRecovery.ts:195-203`（经 `34fdf4c1c`）`callId = event.call_id ?? event.id`，`removePermissionMessage` 按 `id/call_id` 命中 live/recovery 卡；`useTeamPendingPermissions.ts:79-86` 与 `useSiderTeamBadges.ts:61-69` 每 remove 按会话 -1（`Math.max(0,…)`）。

### 5.3 call_id 冲突防护（P1-3）

- AionCore sink（`backend_protocol_sink.rs:212-265`）：`ToolRequest` 在同一写锁内检查空/重复 `call_id`——空 → warn + `Err(InvalidInput)`；重复 → warn + `Err(AlreadyExists)`，保留首卡不覆盖、不推第二张；`aionrs` 侧 `let _ = writer.emit(...)` 忽略 Err（正常无重复路径不变）。
- aionrs（`56d3e98`）：`aion-protocol/src/approval.rs:102-137` `try_request_approval_with_policy` 用 `entry` 仅 Vacant 占槽，重复返回 `DuplicateApproval` 且保留旧 oneshot；`deny_all` 仍立即 Denied；旧签名 `request_approval_with_policy` 重复改为立即 Denied（不覆盖）。`orchestration.rs:524-560` 先占槽后 emit：重复时不 emit `ToolRequest`、不建 `ApprovalWaitGuard`（故不 emit `ToolCancelled`）、产出 `is_error` ToolResult（含 `duplicate call_id '…'`）并继续后续工具（不 `Quit`）。

### 5.4 子代理标识（P1-4）

- AionCore `turn_activity.rs:46-56,996-1018`：`subagent_label` 解析 `[subagent <name>]`（无 `]`/空名/畸形回退）；`Confirmation.title` 存在时标题为 `[subagent <name>] {title}`，title 缺失时用 description 原样（已含前缀，不重复）；`request_id` 仍 `call_id`（空回退 `id`）；总标题截断 `MAX_HEADER_TITLE_TEXT=200`。
- AionUi `MessagePermission/subagentLabel.ts`（与后端同边界；name 前后空白 trim，仅展示差异）、`index.tsx`（displayTitle/cleanDescription/subagentName）、`PermissionRequestPanel.tsx`（title 与 operationBadge 间 chip：`Robot` 图标 + `role='note'` + `title/aria-label`、`data-testid=…-subagent-chip`；CSS `max-width:180px`/窄屏 140px + ellipsis、语义 token）；13 locale `messages.permission.subagent`（zh `子代理 · {{name}}`）+ `i18n-keys.d.ts` +1；无前缀卡不变。

### 5.5 代码地图（本批）

| 层                 | 位置                                                                                                                                                                                                                                                          |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AionCore 协议/事件 | `crates/aionui-ai-agent/src/protocol/events/mod.rs:156-162,333-343`（`ConfirmationRemoved`）                                                                                                                                                                  |
| AionCore sink      | `crates/aionui-ai-agent/src/capability/backend_protocol_sink.rs:212-299`（防重/空 id/`ToolCancelled` 移除）                                                                                                                                                   |
| AionCore stop      | `crates/aionui-ai-agent/src/manager/aionrs/agent.rs:760-798`（单写锁收集+clear）、`:1571-1600`（confirm）                                                                                                                                                     |
| AionCore 流        | `crates/aionui-conversation/src/background_stream.rs:298-329,588-624`、`stream_relay.rs:598,1079-1084,1468-1479`、`service.rs:3963-3972`                                                                                                                      |
| AionCore 活动标题  | `crates/aionui-conversation/src/turn_activity.rs:46-56,996-1018`                                                                                                                                                                                              |
| aionrs             | `crates/aion-protocol/src/approval.rs`（`try_request_approval_with_policy`/`DuplicateApproval`）、`crates/aion-agent/src/orchestration.rs:524-560`、`subagent/approval.rs`（`[subagent <name>]` 前缀）                                                        |
| AionUi             | `useConversationListSync.ts:611-619`、`useAionrsMessage.ts:433-451`、`usePendingConfirmationsRecovery.ts:195-203`、`MessagePermission/{subagentLabel.ts,index.tsx}`、`PermissionRequestPanel.{tsx,module.css}`、`ipcBridge.ts:628`、13 locale `messages.json` |

### 5.6 已知限制与残留（如实）

- **`PermissionResolved{Unknown}` no-op 残留**：取消/停止普通 permission 时只发 `ConfirmationRemoved`（广播 remove），不发 `PermissionResolved{Unknown}`；`stream_relay.rs` 的 `apply_activity_resolution` 对 `Unknown => {}`，故 turn_activity 权限块可能停留阻塞态直到回合结束/其他事件（设计 §2.5 列为可选残留，**未修**，非阻断）。
- **两同 `call_id` 请求不能并存（方案 B backlog）**：AionCore sink 防重 + aionrs 3b 让第二请求显式失败/保留旧请求，两请求不会都成功；真正隔离（命名空间/scoped key）需方案 B（`Confirmation`/`ApprovalManager`/前端索引全链路，未做）。
- **`service.confirm` 反向竞态观察项（P5-1249 残留，未修）**：`service.confirm` 先在 `get_confirmations()` 快照 `conf_id`，再 `agent.confirm` 移除并 resolve，最后按快照广播 `confirmation.remove`（`service.rs:3956-3973`）。若在快照后/confirm 前 `request_stop` 先清空并广播 `ConfirmationRemoved`，随后 `service.confirm` 仍按旧 `conf_id` 再广播一次 remove → 同一 `conf.id` 双 remove（窗口极窄；团队/侧栏计数可能 -2，卡片删除幂等）。与 P5-1247 P2-1 同类但方向相反（stop 已合并写锁，confirm 未在同一锁内“取 id+移除+广播”）。
- **空 `call_id` 跨仓不一致（观察项）**：AionCore sink 对空 `call_id` 返回 `InvalidInput`（不弹卡）；aionrs 3b 把空串当普通 key 占槽并等待，orchestration 忽略 emit Err → 畸形模型输出空 `tool_use.id` 时子代理可能等一个无卡审批直到取消/停止（aionrs 层仅 `error!` 日志；正常 provider 随机 id 不触发）。
- **子代理 `always allow` 共享 category 语义**：子代理与父共享同一 `ToolApprovalManager`；在子代理卡点「always」会把该 category 加入父共享 `auto_approved`，影响父子及后续子代理同类别审批（会话级语义，非子代理隔离）。
- `[subagent <name>]` 为 aionrs→AionCore/前端文本契约；name 前后多余空格后端标题保留原样、前端 chip trim（展示差异）；`title=None` 时 turn_activity 保留字面前缀而前端卡去前缀（两展示面均带来源信息）。
- 未真机：跨回合卡、停止/中断清卡、并发多卡/多子代理、团队计数/侧栏、chip 视觉/深色/窄屏/13 locale 均待 MT-203；AionCore `89f21049` 待 P5-1252 门禁/push；aionrs v0.2.27 已推 tag。
- 验收：`2.2.2-fork.72` 起可验；MT-203 pending（CUA 暂停）。
