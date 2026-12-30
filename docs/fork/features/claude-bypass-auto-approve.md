# bypassPermissions 下 Claude Code 常规工具权限确认自动放行（REQ-067）

关联：REQ-067（见 [ISSUES.md](../ISSUES.md#req-067)）、P5-1635（用户反馈/设计 `design-drafts/p1635/design.md` 239 行）、P5-1664（AionCore 实现 `b02b394a` + 跟进 `90df3c23`）、P5-1669（独立复核 PASS P0=0/P1=0/P2=1/P3=5；`D:\AionUi\.build\tmp\p1669\report.md` 211 行）、P5-1673（小跟进已实施 `90df3c23`；复核 P5-1678 PASS P0=0/P1=0/P2=0/P3=5；`D:\AionUi\.build\tmp\p1678\report.md` 147 行）、P5-1674（首登）、P5-1682（总刷新）、MT-241。**状态：fixed（待验证；fork.84 候选（未 push、未出包、未真机 MT-241 pending）；AionCore `b02b394a` + `90df3c23`；`2.2.2-fork.84` 起包含）**。

> 行号为 AionCore `b02b394a`（复核对象 HEAD）实测；设计稿中行号为设计基线（AionCore `72214b88` / 更早），有出入以本文件与复核报告为准。

## 1. 触发与默认行为

- **适用条件（仅一种）**：claude 直连会话的当前权限模式为 **`bypassPermissions`**——即 `claude_conn.rs` 的 `current_mode_override == Some("bypassPermissions")`（由 `sniff_mode` 从 CLI 的 `system/init`、`system/status` 帧 `permissionMode` 更新；`normal` 归一为 `default`）。`None`（尚未观测）与其它任何模式（`default` / `acceptEdits` / `plan` / `dontAsk` / `auto`）均**不**自动放行（fail-closed）。
- **白名单（13 项，大小写敏感、精确匹配）**：`Bash`、`Write`、`Edit`、`MultiEdit`、`NotebookEdit`、`Read`、`Glob`、`Grep`、`LS`、`TodoWrite`、`WebFetch`、`WebSearch`、`Task`（`BYPASS_AUTO_ALLOW_TOOLS`，`claude_conn.rs:2220`）。不在名单的名字（含新工具、带空白/大小写变体）→ 保持原弹卡路径。
- **永不自动批准（显式拒绝，先于白名单求值）**：空名；`AskUserQuestion`（parser 已路由为 `SessionEvent::Ask`，仍走问答）；CUA 工具（`aionui_common::constants::is_cua_tool_name`：`cua_get_api_reference`/`cua_run_code`/`cua_reset` 及前缀 `mcp__aionui-cua_`，覆盖 claude 的 `mcp__aionui-cua__*`）；**所有 `mcp__*` 前缀**（含团队 MCP `mcp__aionui-team__*` 及其它 MCP）；未知/白名单外工具。`is_bypass_auto_allow_tool`（`claude_conn.rs:2239`）与 `bypass_auto_approve_allowed`（`:2254`）。
- **自动批准链路**（`claude_conn.rs` reader `process_batch`，`:1896-1926` + `spawn_bypass_auto_approve` `:2270-2333`）：
  1. 命中 `SessionEvent::Permission`（`can_use_tool`）且判定允许 → `pending_perms.remove(request_id)`（`std::sync::Mutex` 单赢家；只一次）；
  2. 事件 `metadata` 打标 `{"auto_approved": true}`（`b02b394a` `:1913`；`90df3c23` 起改为 `*metadata = Some(auto_approved_metadata(metadata.take()))` 合并写：`Some(Object)` 保留原键并写 `auto_approved=true`（原 `false`/其它值覆盖为 `true`），非 object/`None` → `{auto_approved:true}`，当前 claude metadata 恒 `None` → 输出不变；新函数 `:2261-2276`；键 `event.rs:852` `PERMISSION_AUTO_APPROVED_KEY`）；
  3. 带标记的 `Permission` 先入 `event_tx` 队列；随后 `tokio::spawn` 执行 `spawn_bypass_auto_approve`：复用 `build_control_response(Approve)` 生成与用户点「允许」完全相同的帧（`updatedInput` 回显、`toolUseID` 匹配、`request_id` 回显）→ 锁与 `answer_permission` 同一 `Arc<tokio::sync::Mutex<Option<BoxedStdin>>>`（reader 新增 `ClaudeReaderState.stdin`，`spawn` 时 `stdin.clone()`）写 `control_response`；
  4. 写成功 → info 日志 + 广播 `SessionEvent::PermissionResolved { kind: Tool, decision: Allow }`；写失败（stdin 不可用或 io 错）→ warn 日志 + `PermissionResolved(Unknown)`（reducer 同样 −1，计数平衡）；
  5. 翻译层：`session_agent.rs:6265` `translate_event` 见 `permission_is_auto_approved(metadata)` 为真 → `return Vec::new()`（**不投影 `AcpPermission`**，前端零确认卡）；`PermissionResolved` 仍翻译为 internal-only 的 `AgentStreamEvent::PermissionResolved`；reducer `Permission` +1 / `PermissionResolved` −1 配对（marked Permission 同步入队先于 spawn → 顺序 `+1 → −1`，`saturating_*` 防下溢）；
  6. 下游：`get_confirmations()` = `pending_permission_requests()` 已因 remove 为空 → 前端恢复卡、团队自动续跑 `pending_confirmation` busy reason、runtime requires-action 均不因该请求触发（这正是修复目标）；`StreamRelay` 的 `PermissionResolved` 对不存在的 turn-activity `perm:{id}` block 为安全 no-op、不广播 WS；`aionui-channel` 对两类事件均映射 None。
- **无 pending 的请求**（如 `can_use_tool` 缺 `tool_use_id` 未注册）：warn `claude bypass auto-approve skipped: no pending permission record`（`:1924`），metadata 不改，走原确认卡路径（不 panic、不写帧）。
- **模式切换即时生效**：判定每次 `SessionEvent::Permission` 现读 `current_mode_override`（`:1905`）：bypass → default 后 Bash 恢复弹卡；default → bypass 后被 CLI 询问的 Bash 自动放行。`sniff_mode_reject`（CLI 拒绝切换）清 override。
- **不改变**：spawn 参数（`--permission-prompt-tool stdio`、`--permission-mode`、`--allow-dangerously-skip-permissions` 一字未改；未加 `--permission-prompts`）；协议/前端；非 claude 后端（aionrs/ACP/codex/antigravity 路径）；`claude_conn.rs:174-214` 缺省/未知模式回退 `default` 的 fail-closed 基线。

## 2. 配置

- **无新增 env / 设置项 / 开关**；白名单是代码常量 `BYPASS_AUTO_ALLOW_TOOLS`（不可配）。
- 触发完全依赖会话权限模式：用户在 AionUi 里把会话/团队切到 `bypassPermissions`（Claude Code 的「全自动」），或既有团队/成员 `session_mode=bypassPermissions`；由 CLI 通过 `system/init|status` `permissionMode` 告知宿主。
- 不改 `~/.claude/settings.json`，不注入 `CLAUDE_CODE_EVEN_MORE_DANGEROUSLY_SKIP_PERMISSIONS`（设计 §2 记录：在本仓传 `--permission-prompt-tool stdio` 且未传 `--permission-prompts none` 的前提下，该 env 被官方文档判定不生效，且 `--permission-prompts none` 会移除 AskUserQuestion / 使 CUA 无法审批——不采用）。

## 3. 代码地图（AionCore `b02b394a`；`90df3c23` 仅改 `claude_conn.rs`：新函数 `auto_approved_metadata :2261-2276` 与测试，`claude_conn.rs` 共 9044 行；其余行号按 `b02b394a`）

- `crates/aionui-session/src/backend/claude_conn.rs`（`90df3c23` 起：`:1909-1916` 打标改为 `auto_approved_metadata(metadata.take())` 合并写、新函数 `:2261-2276`、新增 6 个测试 `:8715-9042`；行号其余按 `b02b394a`）：
  - `:2220` `BYPASS_AUTO_ALLOW_TOOLS`（13 项）；`:2239` `is_bypass_auto_allow_tool`；`:2254` `bypass_auto_approve_allowed`（读 `current_mode_override`）；
  - `:1896-1926` `process_batch` 自动批准分支（`:1905` 判定、`:1910-1916` remove+打标、`:1919-1926` 无 pending warn）；`:1952` 调用 `spawn_bypass_auto_approve`；
  - `:2270-2333` `spawn_bypass_auto_approve`（复用 `build_control_response`；`:2296` stdin 不可用；`:2301-2310` 成功 info + Allow；`:2311-2320` 失败 warn + Unknown；`:2321-2332` 发 `PermissionResolved`）；
  - `ClaudeReaderState.stdin`（`:830` 邻域；`start_claude_reader` / `reader_task` / `spawn` 传同一 stdin Arc；wake 换槽同一 tokio Mutex）。
- `crates/aionui-session/src/event.rs:852` `PERMISSION_AUTO_APPROVED_KEY = "auto_approved"`；`:857-862` `permission_is_auto_approved`（严格 `Value::as_bool`，仅 JSON `true`；`false`/`"true"`/`1`/缺失→false）；`:383-386` 字段注释。
- `crates/aionui-ai-agent/src/session_agent.rs:6265` `translate_event` 抑制投影；`:1752-1799` `get_confirmations()`。
- `crates/aionui-session/src/lib.rs:78` re-export `permission_is_auto_approved`（`PERMISSION_AUTO_APPROVED_KEY` 仅 crate 内用）。
- 既有相关（未改）：`claude_conn.rs` `build_control_response`（与 `answer_permission` 共用）、`sniff_mode`；`aionui-session/src/reducer.rs:334-368`（`Permission` +1 / `PermissionResolved` −1，不读 metadata/decision）；`aionui-team/src/service/autonomy.rs:600-602`（`pending_confirmation` busy reason）、`:786-790`（blocked 判定）；`aionui-common/src/constants.rs` `is_cua_tool_name`。

## 4. 日志关键字清单（REQ-067 相关）

| 关键字（原文）                                                             | 级别     | 字段                                                                                                        | 含义                                                                                                 |
| -------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `claude permission auto-approved in bypassPermissions mode`                | info     | `conversation_id`、`request_id`、`tool_name`、`policy="bypass_permissions_auto_allow"`（无 input/命令正文） | 自动批准成功写入 allow `control_response`（`claude_conn.rs:2301-2310`）                              |
| `claude bypass auto-approve could not write control_response`              | warn     | `conversation_id`、`request_id`、`tool_name`、`error`                                                       | 写 stdin 失败，发 `PermissionResolved(Unknown)`（`:2311-2320`）                                      |
| `claude bypass auto-approve skipped: no pending permission record`         | warn     | `session_id`、`request_id`、`tool_name`                                                                     | 命中白名单模式但无 pending 记录，走原卡（`:1919-1926`）                                              |
| `claude control_response (permission answer) written to stdin`             | info     | 既有字段                                                                                                    | 人工应答路径（用户点允许/拒绝）；自动批准不会打印该行                                                |
| `auto-continue deferred: teammate busy … reasons="…pending_confirmation…"` | （既有） | `team_id`/`busy_slot_ids`/`reasons`                                                                         | 修复目标：bypass 会话的常规工具请求不再产生 `pending_confirmation` defer（若同时有其它原因如实分辨） |

巡检口径：自动放行的请求应有 info marker 且**无**对应的人工 `permission answer written to stdin`；CUA/MCP/非 bypass 的请求仍应出现人工应答行；`could not write` / `skipped: no pending` 两条 warn 正常应为 0。

## 5. 安全边界与已知限制

- **边界 §4.4（设计明示，Lead 批准接受）**：bypassPermissions 下白名单工具的 `can_use_tool` 被宿主自动 `allow`，因此**一并豁免**了 CLI 在 bypass 下仍会 prompt 的「任何模式都不自动批准」项——包括 critical-path removal（如变量下 glob 删除 `rm -f "$OUT"/*.png`；本次三条被卡命令均属此类）、无法排除危险 rm 的 Bash 命令（第 1 条 powershell 包装命令疑似此类，具体触发条目未核实）、不可追踪命令、用户显式 `ask` 规则（当前用户无）及其它经同一通道到达的项。这是「用户显式选择 `bypassPermissions`（全自动）+ 要求不再被审批卡阻塞」的预期后果；CLI 文档本身说明 bypass 模式会跳过大多数保护。
- **CUA 不弱化**：`is_cua_tool_name` 命中（含 `mcp__aionui-cua__*`）与所有 `mcp__*` 永不自动批准 → 与用户「CUA 需要审批是正确的」一致，也与 aionrs 路径（yolo 下 CUA 仍审批）一致。
- **白名单范围决定（P3-4）**：13 项按 Lead 批准清单原样，其中 `Task`（子代理）/`MultiEdit`/`NotebookEdit`/`LS`/`TodoWrite`/`WebFetch`/`WebSearch` 部分在当前 CLI 版本可能已弃用或改名——不在名单的名字保守弹卡；`Task` 自动放行属范围决定。不自动放行 `mcp__aionui-team__*`（团队 MCP 仍弹卡；如未来要放行应作为独立项评估）。
- **P2-1（已关闭：`90df3c23` / P5-1673；复核 P5-1678 P2=0）**：写 stdin 失败（stdin None 或 io 错）→ 以 `PermissionResolved(Unknown)` 结束、pending 已 remove、marked Permission 被抑制 → 无卡可重试，CLI 若仍等待只能靠其自身超时/取消（与既有 `answer_permission` 写失败后 pending 已消费同样不可恢复）。`90df3c23` 补 `bypass_auto_approve_stdin_failure_resolves_unknown_without_panicking`（`:8780`；`FakeAgentIo::with_gated_tail` 门控后替换 stdin 为 `None` 或 `FailingStdin`→`BrokenPipe` 两 case：marked flag=`Some(true)`、`PermissionResolved=Some(Unknown)` 非 Allow、200ms 内无第二条 Resolved、60ms 后 pending 空、无 panic）与 `answer_permission_first_leaves_reader_auto_approve_skipping_without_pending`（`:8833`；自动批准先赢：Allow、恰 1 帧 `control_response`、pending 空 → 后续 `dispatch(AnswerPermission)` 返回 `Err(BackendError::Transport(msg))` 含 `no pending permission for request_id req-170`、无第二帧/第二 Resolved；反向为等价模拟（预置 pending → 用户先 dispatch 赢 → 释放无 `tool_use_id` 帧 → reader 见 None 走 warn 跳过）——`pending_perms.remove` 单赢家、无死锁）。
- **P3 备注（复核 P5-1669；P3-2/P3-3 已由 `90df3c23` 关闭，P5-1678 PASS；余项 P3-1/P3-4 与 P5-1678 P3-1~P3-5 仅记录/可选强化）**：
  - P3-1 瞬态 requires-action 窗口（推断）：`Permission(+1)` 与 `PermissionResolved(−1)` 之间 reducer `waiting_on_approval=1` → `orchestrator` 可能发 1 帧 `PermissionRequested` 快照（`can_send=false`），随后归零；窗口取决于 `tokio::spawn` 调度与 stdin 锁等待（通常微秒–毫秒；前端无卡、`get_confirmations()` 已空），真实时长与可见性未测。
  - P3-2（**已关闭**：`90df3c23`）`metadata` 打标改为合并式 `auto_approved_metadata(metadata.take())`（`:2261-2276`）：`Some(Object)` 保留原键并写 `auto_approved=true`（原 `false`/其它值覆盖为 `true`）、非 object/`None` → `{auto_approved:true}`；`permission_is_auto_approved` 仍严格 `as_bool()`；当前 claude metadata 恒 `None` → 生产输出不变。
  - P3-3（**已关闭**：`90df3c23`）边界矩阵与严格 bool：白名单 denied 列表追加 10 项（`BASH`/`Bash `/` Bash`/`Bash\n`/`Read `/` read`/`MCP__aionui-cua__cua_run_code`/`mcp__aionui-cua`/`mcp__aionui-cua_`/`mcp__`）+ reader 级 5 请求 flag 全 `Some(false)`、stdin 空、pending=5（`:8319-8331`、`:9004-9042`）；`permission_auto_approved_mark_requires_strict_boolean_true`（`:8975`）对 `"true"`/`1`/`1.0`/`[true]`/`{"value":true}`/`null`/`false`/`{"other":true}`/`{}`/顶层 `true`/`None` 全 false。
- **其它限制**：不影响 ACP 路径（`permission_router.rs` 仅对 ACP 的 team MCP 自动选 Allow，不覆盖 Bash/claude 直连）；不改前端与协议；白名单随 CLI 工具改名/新增会过时（新工具默认弹卡，属保守失败）；`broadcast` 1024 缓冲若真实负载溢出可能 +1/−1 不同步（通用既有风险，非本改动特有）；`~/.claude/settings.json` 的 env/allow 规则方案未采用（设计 §4.2 方案 B/C 不做）。

- **P5-1690 交叉回归审计注记（只读；`D:\AionUi\.build\tmp\p1690\audit.md` 56 行；基线 AionUi `6afcf3d57`/AionCore `4a849021`；结论 P0=0/P1=0/P2=0、P3 10 观察；P5-1711 回写）**：① **P3-a1** `GET /api/conversations/{id}/approvals/check`（`aionui-conversation/src/routes.rs:206`→`service.rs:4149-4170`→`agent_task.rs:462-472`）仅覆盖 aionrs（`check_approval`）；claude 直连（`Session`）恒 `approved:false`、不感知本功能自动放行（AionUi `packages`/`tests` 0 引用）——外部若据此判断「bypass 下 Bash 免批」会得保守 false，**台账/文档注明仅 aionrs**；② **P3-a5（潜在）** `session_agent.rs:5224-5287` `persist_tier()` 把 `Permission`/`PermissionResolved` 归 `PersistTier::DisplayAndState` 但全仓 **0 调用**（仅 `lib.rs:76,79` re-export）→ 当前无消费者持久化 `metadata`；**若未来启用按 `persist_tier` 落盘会话事件，需先过滤 `auto_approved` 标记**，否则 `{\"auto_approved\":true}` 会随事件进入 display/state 持久化；③ **P3-a4** `aionui-session/src/event.rs:378-380`、`backend/acp_conn.rs:1581-1582` 注释残留「外注入 `PermissionAuthorizer` 自动批准 team-MCP allowlist」（全仓无该符号，实际在 `permission_router.rs`）——下次触碰时更正注释；④ P3-a2 `tools.labels.auto_approved` 既有死键（0 引用）无需动作；P3-a3 两后端策略分叉已写明；P3-a6 瞬态 `waiting_on_approval` 毫秒窗同 P5-1669 P3-1；⑤ P5-1634 A 新 warn 字段顺序（`dropped_count`/`window_ms`/`event_counts` 插在 `event_name` 与 `code` 之间，`code` 后移）：仓内解析器 0 依赖、仓外脚本未审（未核实）；P3-b2 `ClientInfo` 新 `pub(crate)` 字段无影响；⑥ **verify 候选注记**：`decode_failed`、`failed_images`（及 `dropped_count`/`window_ms`/`event_counts`）在 fork.83 `aioncore.exe`（147,330,048 B，sha256 `ec86abdc…`）只读 `bytes.count`=0 → 可作 fork.84 新候选（`new>0` 待新包 probe）；原图片失败文案各=1（fork.83 已有，不作新增）。

## 6. 测试与复核（已核实）

- 独立复核 P5-1669（`D:\AionUi\.build\tmp\p1669\report.md` 211 行；对象 `b02b394a`，复核时 HEAD 未变、工作树仅 4 既有 untracked JSON）：**PASS，P0=0 / P1=0 / P2=1 / P3=5**；提交范围 4 文件 +780/−1（`claude_conn.rs` +672、`session_agent.rs` +86、`event.rs` +20、`lib.rs` +2/−1）、父 `9f5ebd4a`、无 AI 署名、spawn 参数未改。
- 实跑（2026-12-31 01:53–02:00；HEAD `b02b394a`）：`cargo nextest run --offline -p aionui-session -j 1 --build-jobs 1` → `Summary [ 87.197s] 692 tests run: 692 passed, 2 skipped`（exit 0；9 个新测试全 PASS）；`-p aionui-ai-agent` → `Summary [ 237.643s] 1452 tests run: 1452 passed, 12 skipped`（exit 0；3 个新测试全 PASS）；`cargo clippy --offline -p aionui-session -p aionui-ai-agent --all-targets -j 1 -- -D warnings` exit 0（`Finished dev profile … in 1.42s`，缓存命中未重编）；`cargo fmt --all -- --check` exit 0。
- 新测试：`claude_conn.rs` 9 条（白名单矩阵 `:8275`、模式矩阵 `:8317`、bypass+Bash 自动批准并打标 `:8349`、CUA 永不 `:8405`、MCP/未知永不 `:8439`、非 bypass 仍弹卡 `:8480`、AskUserQuestion 保持 Ask `:8523`、模式切换即时生效 `:8573`、无 pending/cancel `:8634`；行号 `b02b394a`）；`session_agent.rs` 3 条（`auto_approved` 不投影卡 `:8104`、非真值/无标记仍投影 `:8126`、`PermissionResolved(Allow)` 翻译 `:8159`）。旧测试零改动。
- 静态核对：白名单拒绝优先级、`current_mode_override` 仅 `bypassPermissions`、写帧与用户允许同一 `build_control_response`、`auto_approved` 打标点唯一（其它后端 `Permission.metadata` 为 None 或仅固定键）、下游计数/确认/渠道/turn-activity 平衡（报告 2.3–2.6）。
- **跟进 `90df3c23`（P5-1673）复核 P5-1678 PASS**（P0=0/P1=0/P2=0/P3=5；`D:\AionUi\.build\tmp\p1678\report.md` 147 行；对象 HEAD `90df3c23` 父 `6cb3c57e`；1 文件 `claude_conn.rs` +356/−3；无 AI 署名、`git diff --check` exit 0）：`−3` 行 = 旧覆盖式打标表达式被 `auto_approved_metadata` 替换，旧测试零改动/零弱化；metadata 合并正确且安全、P2-1(a) 两例真实有效、P2-1(b) 正向锁定精确、P3-3 边界矩阵与严格 bool 真实有效；余项 P3-1~P3-5 仅记录/可选强化（P3-1 stdin 失败两例的 `captured…is_empty()` 属平凡断言（关键判据 Unknown/单条 Resolved/pending 空独立成立，非假绿）；P3-2 `has_duplicate_permission_resolved` 200ms 负向窗口（更迟重复会漏检，本地 fake 即时足够）；P3-3 反向用例为等价模拟；P3-4 测试计数口径（nextest 按函数计 6 个新测试，692→698；工程师回报「新 7 用例」为 filter/口径差异）；P3-5 clippy 等 build 锁 1m37s 因 P5-1677 在途、fmt 覆盖在途状态 exit 0、nextest 缓存命中 0.86s）。实跑：`cargo nextest run --offline -p aionui-session -j 1 --build-jobs 1` → `Summary [ 92.969s] 698 tests run: 698 passed, 2 skipped`（exit 0；6 个新测试全 PASS）；`cargo clippy --offline -p aionui-session --all-targets -j 1 -- -D warnings` exit 0；`cargo fmt --all -- --check` exit 0。

## 7. 未核实 / 待补

- **真机全未验**（MT-241 pending）：① bypass 会话执行 `rm -f "$OUT"/*.png` 形态 Bash 是否不再弹卡并实际执行；② 日志是否出现 `claude permission auto-approved in bypassPermissions mode`（含 request_id/tool_name/policy）；③ `auto-continue` 是否不再因该请求 `pending_confirmation` defer；④ CUA 在 bypass 下仍弹审批；⑤ default/acceptEdits 等仍弹卡；⑥ AskUserQuestion 仍可问答；⑦ 任意 `mcp__*` 仍弹卡；⑧ 真实 CLI 的 `system/init|status` `permissionMode` 字符串与 `normal→default` 归一；⑨ 写失败路径的真实发生面与后果；⑩ P3-1 瞬态窗口真实时长/可见性。
- 真实 CLI 是否对自动 `control_response(allow)` 实际执行被卡工具（单测只证明帧与人工允许路径字节等价）——需真机日志/transcript。
- 第 1 条 powershell 包装命令（`reg export …; reg query …`）的确切 CLI 触发条目未核实（推断属「无法排除危险 rm」类）；CUA 工具在 claude 直连 bypass 下是否本就走 `can_use_tool` 未实测（设计 §5）。
- P5-1673 已完成（`90df3c23`；复核 P5-1678 PASS，P2-1/P3-2/P3-3 关闭）；P5-1678 P3 余项仅记录/可选强化（见 §6）；真机未验项同 §7 前三条。
- P5-1690 交叉回归审计已回写（P5-1711）：P0/P1/P2=0，P3 10 观察（见 §5 末条与 ISSUES #req-067）；P3-a1/a5 为台账注明项，P3-a4 注释更正属可选代码改动（未做）。
- 未跑全量 workspace / gate；clippy 为缓存命中（未重编复验）；`aionui-app` 层未审（不复核对象范围）。
