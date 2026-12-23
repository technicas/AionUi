# 子代理任务编排改进（aionrs A/B/C/B2）与团队角色提示（AionCore）

关联：REQ-055（Phase 2 2A solo Goal 同期批次）、[team-autonomy.md](./team-autonomy.md)、MT-202、P5-1187/1188/1196/1197/1207/1212、P5-1180/1184（来源报告，上游侦察 P5-1210 清查改写）；aionrs v0.2.26（`96786fd`，tag `v0.2.26`）；AionCore `81185c87`、`752c7631`、`a4d75f73`。**状态：fixed（待验证；aionrs 提交 `4ed7829`/`96c9315`/`11afc5f`/`9e0fe77`/`36f0fd7`/`ca7f4c2`/`96786fd`，tag `v0.2.26`=`96786fd` 已推；AionCore `81185c87`/`752c7631`/`a4d75f73` 已 push（`945ecda1..a4d75f73`，全量门禁 10910 passed / 53 skipped），`Cargo.lock` 已钉 `v0.2.26#96786fd`；`2.2.2-fork.71` 起包含/可验；未真机，MT-202 pending）**。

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
