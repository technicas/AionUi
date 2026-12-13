# 需求与缺陷库

> **团队必读**：所有成员在开始任何 fork 维护工作前，先读本文件；新需求/缺陷一律先在此建档，再动手。
> 后续要做什么，从这里挑（优先「待处理」区）。

- 类型：`需求` / `缺陷`
- 状态：`open` / `fixing` / `fixed` / `verified` / `verified-clean`（本地核对无需修复）/ `已评估待排期`（评估完成，暂不修）/ `wontfix`
- 证据等级：**代码事实**（读过源码）/ **实测**（命令或运行结果）/ **推断**（未验证）

## 背景

上游 `iOfficeAI/AionUi` 自 v2.2.2（2026-09-09）起近 3 个月未发布安装包，源码已标注为 final discontinued build（见 `discontinuedBuild.ts`）。同期 AionCore 与 aionrs 也停止发版，仅剩零散的依赖版本提交。

因此本仓库转为自维护 fork。目标不是追上游新功能，而是：

1. **保证日常使用不中断**：渠道、模型、构建链路保持可用；
2. **修复自身实际遇到的问题**：以本表格为准，逐条记录、逐条验收；
3. **构建、发版、文档全部自持**：不依赖上游的 CDN、Release 或自动更新。

---

## 一、待处理（open / fixing）

| ID      | 类型 | 标题                                                                                            | 优先级 | 状态                                                           | 摘要                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------- | ---- | ----------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BUG-001 | 缺陷 | 飞书卡片按钮提示「目标回调服务超时未响应」                                                      | 高     | verified                                                       | 长连接下 card.action.trigger 未处理、ACK 错（代码事实）。实测（LARK_DATA_FRAME_DIAG）：卡片事件未分帧（sum=1,… [详情](#bug-001)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| REQ-005 | 需求 | 飞书长连接下支持卡片按钮（New Session 等）                                                      | P1     | fixing                                                         | 见 BUG-001 [详情](#req-005)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| BUG-022 | 缺陷 | 资源管理器复用窗口后只闪任务栏，不弹到前台                                                      | 中     | fixed                                                          | 用户实测（4f2e4194）：MT-013 确认不再重复开窗，但资源管理器只在后台获得焦点，任务栏图标闪烁，窗口没有前置。根因（推断）：SHOpenFolder… [详情](#bug-022)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| BUG-021 | 缺陷 | 会话运行中斜杠命令补全延迟数十秒                                                                | 中     | fixed（打包态待 MT-020）                                       | 用户实测（760a87be）：执行 /compact 前两次输入 /com 均无补全，等待十几秒到半分钟后 /compact 才出现。已排除 Agent 初始化… [详情](#bug-021)                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| BUG-023 | 缺陷 | 飞书渠道重复投递：用户未发消息却收到重复内容                                                    | 高     | open                                                           | 用户实测（4f2e4194）：飞书时不时收到重复消息。前序会话「新会话创建测试」（id 01f785f2，source=lark，绑定群 oc_0e1cfcad… [详情](#bug-023)                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| BUG-024 | 缺陷 | 团队并行视图设成 2/3/4/5 列后，超出部分没有横向滚动条                                           | 中     | fixed                                                          | 用户实测（90032914）：列数设置生效、列宽正确，但成员数多于所选列数时看不到后面的列，无法横向滚动。推断（未验证）：外层滚动容器 overflow-x 未… [详情](#bug-024)                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| BUG-025 | 缺陷 | 并行视图左切箭头动画方向错误                                                                    | 低     | verified                                                       | 用户实测（6451fa4d）：横向滚动可用、右切正常；左切时动画仍向右。相关：TeamPage.tsx 的 scrollToPrev/scrollIntoNex… [详情](#bug-025)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-026 | 缺陷 | 会话菜单「永久删除」被截断，需滚动才能看到                                                      | 低     | fixed                                                          | 用户实测（75abb1d9，截图）：会话行右键菜单展开后「永久删除」在底部被截断，出现滚动条。根因：ConversationRow.tsx:353 Dropdo… [详情](#bug-026)                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| BUG-027 | 缺陷 | 建议占位上右键无反应，菜单不出现                                                                | 中     | fixed（已随交互改版移除右键）                                  | 用户实测（打包 App，占位可见）：右键灰色建议没有任何反应。实测复现（App asar + 隔离 userData + CDP）：右键文字本身命中 sendb… [详情](#bug-027)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| BUG-020 | 缺陷 | cargo test -p aionui-shell 在 Windows 上必有一条失败                                            | 低     | fixed                                                          | 实测：linux_show_item_percent_encodes_spaces_in_uri 失败，实际输出未编码的 file:///home/user/M… [详情](#bug-020)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| BUG-018 | 缺陷 | 右键「在资源管理器中打开」重复触发会打开多个资源管理器窗口                                      | 中     | fixed                                                          | 根因（代码事实）：AionCore shell.rs:35-37 Windows 分支执行 explorer /select,<path>，每次都是新进程，不复… [详情](#bug-018)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| REQ-018 | 需求 | 产品改名为 AIDock（暂缓执行，先调研）                                                           | 中     | open                                                           | 已定名 AIDock（副标题 "All your AI agents, one dock"）。名称查重已完成：GitHub/npm/PyPI/crates 包名… [详情](#req-018)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| REQ-019 | 需求 | 会话支持删除（不只是归档）                                                                      | 中     | fixed                                                          | 现状：无用会话只能归档，归档列表会越积越多。用户要求提供删除能力 [详情](#req-019)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| REQ-020 | 需求 | 长会话中模型输出退化为单字（DeepSeek，压缩后仍复现）                                            | 高     | open                                                           | 用户实测：与 DeepSeek 长时间对话后，回复与思考过程退化为「好」「改」等单字；执行压缩后仍不恢复。在其他软件中的惯例是重开新会话，但团队模式不希望频繁新… [详情](#req-020)                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| BUG-013 | 缺陷 | 飞书渠道重启后不自动连接                                                                        | 中     | fixed                                                          | AionCore `940a6343`（已推送）：60s 周期 reconcile（`aionui-channel/src/manager.rs:483-491`）+ WS 终态回写（`plugins/lark/plugin.rs` terminal_error → `status()=Error` → `connected=false`）；启动重试保持 3 次（1s/2s/4s）。P5-213 实跑：reconcile 4、errored_plugin_reports_not_connected、restore_retries_transient_start_failure_until_success、`--features lark` terminal_ws_error_is_reported_as_error_status 各 1 passed。 [详情](#bug-013)                                                                                                                                                                    |
| REQ-009 | 需求 | AI 推荐建议以灰色占位显示在输入框，右键实体化后可直接回车发送                                   | 中     | verified（683a2c8a 用户验收：出现/灰色/右箭头采纳/输入后消失） | 现状：用户需手动复制或打字「同意/同意A」，操作成本高 [详情](#req-009)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| REQ-010 | 需求 | 消除「已安装 claude 高于验证版本」的每次新会话提示                                              | 中     | blocked                                                        | 现状：本地 2.1.337，代码 VERIFIED_CLAUDE_VERSION = "2.1.287"（cli_version.rs:39），每次新会话提示。… [详情](#req-010)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| REQ-011 | 需求 | 新增设置：消息立即发送（插话）还是排队                                                          | 中     | fixed                                                          | 当前行为：AI 生成中可输入并发送，消息自动排队，等本轮结束再插入会话，不打断。现状只有排队，无选择 [详情](#req-011)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-014 | 缺陷 | AI 生成中发送「图片+文字」被拒，提示放到草稿箱                                                  | 中     | fixed                                                          | 根因（代码事实）：ACP busy 分支 !supportsMidturnDelivery && isBusy 直接 toast+拒绝，不读附件（AcpSend… [详情](#bug-014)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| BUG-015 | 缺陷 | 右键「在资源管理器中打开」只打开目录，未选中目标文件                                            | 中     | verified                                                       | 根因（代码事实）：AionCore shell.rs Windows 分支只传父目录给 explorer [详情](#bug-015)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| BUG-016 | 缺陷 | 不支持预览的格式，右键菜单文案与其他路径不一致                                                  | 低     | verified                                                       | 用户实测（9dd5fd2d）：.doc 等 unsupported 文件右键显示「打开文件所在目录」 [详情](#bug-016)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| REQ-014 | 需求 | 团队并行视图的列宽/列数控制                                                                     | 中     | fixed                                                          | 现状：各角色列宽固定，长内容被压缩，无法按需调整 [详情](#req-014)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| REQ-017 | 需求 | 不支持预览的路径也应有可交互视觉提示                                                            | 中     | verified                                                       | 用户建议：.xls 等 unsupported 路径左键无动作，但右键有菜单；当前没有下划线/手形光标，用户不知道可以右键 [详情](#req-017)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| BUG-019 | 缺陷 | 粘贴图片后不发文字就无法发送                                                                    | 中     | verified                                                       | 用户实测（760a87be）：复制图片粘贴到输入框，发送按钮不可用/回车无反应；补一个字符「1」后才能发出。根因（代码事实）：SendBox/index.tsx… [详情](#bug-019)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| REQ-015 | 需求 | URL 链接支持右键「在默认浏览器中打开」                                                          | 中     | fixed                                                          | 现状：点击 URL 可能在右侧预览或内置浏览器打开；无法直接交给系统默认浏览器 [详情](#req-015)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| REQ-016 | 缺陷 | 团队消息投递缺少「已受理」确认，Lead 被迫轮询                                                   | 中     | fixed                                                          | 现状：team_send_message 只返回投递瞬间状态（queued/running、active_turn_id），不保证对方真的开始处理；任务板不会因… [详情](#req-016)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| REQ-012 | 需求 | 消息中的文件/目录路径可交互：左键预览、右键在资源管理器打开                                     | 中     | fixed                                                          | 注入点：MarkdownView 的 code 分支（Markdown/index.tsx:91-97、CodeBlock.tsx:100-107）。仅行内单行… [详情](#req-012)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| REQ-013 | 需求 | 编辑 MD 文档后，已打开的预览面板自动刷新                                                        | 中     | fixed                                                          | 根因：预览打开时一次性读取无重读；既有 fileStream 只覆盖后端写入，目录监听只标记 stale（PreviewContext.tsx:584-614、… [详情](#req-013)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| BUG-028 | 缺陷 | terminal::tests::default_cwd_applies_when_agent_sends_none 在 Windows 必失败                    | 低     | fixed                                                          | `33e2e0cb`：Windows 下改用 `cd`，比较前去掉 `\\?\` verbatim 前缀（`terminal.rs:489-516`），仍验证默认 cwd 生效；P5-207 在 HEAD `d74e22bc` 实跑通过。 [详情](#bug-028)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| BUG-029 | 缺陷 | capability::cli_process 两条 cwd 用例并发运行高概率失败（taskkill 竞态）                        | 低     | fixed                                                          | 根因不是并发顺序，而是 kill 已退出进程返回非零被映射为 Err；`33e2e0cb` 改为缺失进程视为成功（128 / 本地化 stderr / tasklist 兜底，`stderr_monitor.rs:62-122`）；P5-207：5 轮并发 14 passed + 全量 lib 1031 passed。 [详情](#bug-029)                                                                                                                                                                                                                                                                                                                                                                                 |
| REQ-021 | 需求 | 上下文占用达 60% 时提示模型择机压缩、75% 强制兜底                                               | 高     | fixed（核心路径已验证，MT-027 待验）                           | 用户需求：长会话上下文过长时自动压缩。实现：AionCore abc0d573/0109819a 新增 60% 提示与 75% 强制；a7fb2120 修「保底… [详情](#req-021)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| REQ-022 | 需求 | 团队 Agent 向 Lead 汇报时可选是否发送 Windows 系统通知，默认关闭                                | 中     | fixed（AionUi 731292f6+80ae9e2，待出包目验）                   | 用户实测（2026-12-08）：团队里每个 teammate 回合结束都会弹 Windows 通知；团队场景下用户主要跟 Lead 交流，teammate 向… [详情](#req-022)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| REQ-023 | 需求 | 主动压缩咨询：≥60% 时每回合停顿后由软件询问模型是否压缩（默认每回合问）                         | 高     | fixed                                                          | AionCore `36c4d02f` 实现不可见咨询回合（`compact_policy.rs`）；P5-277 `6723aec4` 改为 ≥60% **每回合**询问（`step_percent` 默认 0，非 0 可节流；60% 下限与 75% 强制不变）；旧「每回合提示注入」已删除；真机链路见 BUG-041 QA 7/7。 [详情](#req-023)                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-030 | 缺陷 | aionui-file 两条目录树用例在 Windows 必失败（相对路径分隔符断言）                               | 低     | fixed                                                          | `33e2e0cb`：断言改为 `Path` 比较（`service.rs:1100-1104`），仍验证相对路径结构；P5-207 通过。对外 `relative_path` 契约是否要求正斜杠未核实，若需要另立需求。 [详情](#bug-030)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| BUG-031 | 缺陷 | aionui-team 集成测试 3 条在 Windows 必失败（临时工作区路径断言写死 /）                          | 低     | fixed                                                          | `33e2e0cb`：断言改 `Path` components / `ends_with`（`session_service_integration.rs:3153-3160`）；P5-207 通过。 [详情](#bug-031)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| BUG-033 | 缺陷 | Markdown 表格列宽不自适应，长文本列被压得过窄                                                   | 中     | fixed（待打包实测）                                            | 预览面板中每列硬设 120px 下限，6 列时长文本的摘要列被压窄、靠换行撑高；同文件在其他 MD 编辑器列宽更合理。 [详情](#bug-033)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| BUG-034 | 缺陷 | MCP 检测命令超时后残留子进程，测试进程无法退出（AionCore）                                      | 中     | fixed                                                          | 实测 `aionui-app --test mcp_e2e get_agent_configs` 测试体执行完但进程不退出（--exact >10 分钟），残留 mcp_e2e-\*.exe 锁住产物致 LNK1104。 [详情](#bug-034)                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| REQ-024 | 需求 | 长程稳定性：空闲回收与重建导致「时不时断」，需保障会话连续性                                    | 高     | fixed（测试通过，待打包目验）                                  | 会话空闲 10 分钟（团队 30 分钟）后回收 CLI 进程，下次消息重建且前端无「恢复中」提示，长任务体验像被中断；日志无崩溃。 [详情](#req-024)                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| REQ-025 | 需求 | 团队活动期间编辑助手规则后需即时生效，无需新建团队                                              | 高     | fixed（测试通过，前端进行中）                                  | 设置→助手→规则已有编辑入口（RulesSection.tsx），但会话创建时把规则快照写入 DB，运行中的团队会话不重读；重启软件也无效。 [详情](#req-025)                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| BUG-036 | 缺陷 | 端口探测测试在 Windows 上超过 120 秒，拖慢全量测试                                              | 低     | fixed（待真机复测）                                            | `port_timeout_on_no_listener` 用 `start_paused`，但 `is_port_listening` 的真实 `TcpStream::connect` 不受虚拟时钟控制；Windows 上部分端口等待系统超时。 AionCore `db08b159`（250ms 连接超时 + 15s 总 deadline）。 [详情](#bug-036)                                                                                                                                                                                                                                                                                                                                                                                    |
| BUG-037 | 缺陷 | aionrs 会话不产生 usage，REQ-023 压缩咨询对 aionrs 不可达                                       | 高     | partial（usage 帧已修；REQ-023 咨询仍不可达）                  | AionCore `390a4f06` 已让 aionrs usage 帧用 `context_usage`/`context_window`（见 BUG-052）；但 REQ-023 的百分比 latch/consult 对 aionrs 仍无 SessionAgentTask pump，方案已落 doc-center（`2026-12-11-aionrs-usage-latch-and-consult-plan.md`，`6a68d0a`），单独立项。 [详情](#bug-037)                                                                                                                                                                                                                                                                                                                                |
| BUG-038 | 缺陷 | `.cmd/.bat` 扩展钩子缺 `/C`，status=0 但脚本未执行                                              | 中     | verified                                                       | 修复 `d1c8b6c7`（cmd/bat 走 `cmd /C`）；`43fbccbe` 补 .bat 空格路径 marker 用例，`lifecycle_hooks_test` 13 passed（P5-200）。 [详情](#bug-038)                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| BUG-039 | 缺陷 | 扩展路径含空格时 `.ps1` 钩子失败（路径被空格截断）                                              | 中     | verified                                                       | 修复 `19df000a`（`-File` + 参数数组，无 `-ExecutionPolicy Bypass`——非 Windows pwsh 不合法）；`43fbccbe` 补测试。 [详情](#bug-039)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| BUG-040 | 缺陷 | 汇报会话已转述消息但用户端未看到（跨会话→渠道投递丢失）                                         | 高     | fixed（待复测）                                                | 汇报会话 e6642027 已输出转述内容，用户手机未收到；Lead→汇报会话→用户链路中某段丢失，根因已定位：CLI-initiated turn 未创建 relay。 AionCore `a9068865` 改为回合级出口 + 共享 registry；根因见详情。 [详情](#bug-040)                                                                                                                                                                                                                                                                                                                                                                                                  |
| BUG-041 | 缺陷 | 压缩咨询回合秒回 no_answer，模型实际未回答（REQ-023 无效）                                      | 高     | fixed（QA 7/7 已验证）                                         | 真机日志：percent=72 dispatched 后 0.23s 即 `no clear answer; treating as NO_COMPACT`，is_error=false；评估回合没有真正等待模型回复。 AionCore `d1d891a6`。 [详情](#bug-041)                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| BUG-042 | 缺陷 | 评估回合模型不产生有效回答，只能空等 60s 超时（fork.5 真机）                                    | 高     | fixed                                                          | a0dded96 在 74%/76% 各 dispatch 一次，收到 empty terminal ×2，60s 超时 NO_COMPACT；AionCore `91d2b0c6` 修复后 fork.6 双证 7/7（真机 3141/3435ms，隔离 2704/2849/2116ms），empty terminal / timeout / no clear answer 计数均为 0。 [详情](#bug-042)                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-043 | 缺陷 | 咨询进行中用户插话导致 turn 卡死（fork.6 真机）                                                 | 高     | verified                                                       | 用户 turn 的 CLI 帧被咨询抑制吞掉、terminal 被 epoch 校验丢弃，claim 永不释放、界面无限转圈；AionCore `5766fa31` 按 gen 抑制 + 用户插话抢占排队修复。fork.8 真机 3/3 通过。 [详情](#bug-043)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| BUG-044 | 缺陷 | Lead 被 teammate 唤醒的 turn 误发桌面通知                                                       | 中     | fixed（fork.9 起进包，待复测）                                 | 2026-12-10 07:22 连续 3 条「已完成本轮回复」通知，来自 Lead 会话 176417eb 的短 turn（0.2–9 秒）；finish 帧无来源字段。AionCore `0c2e2b22` + AionUi `3e88f8c12`（fork.9 起进包）。 [详情](#bug-044)                                                                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-045 | 缺陷 | /compact 已执行但上下文百分比不降（压缩后 usage 快照滞后）                                      | 中     | partial（ACP 侧已尽力；aionrs 缺口另立 BUG-052）               | ACP 侧压缩后上游无新数据，立即算准不可行（P5-201）；已上线 B 方案 + 前端 stale 态（`9a0451d6b`，显示「刷新中」）。aionrs 侧协议不带本地估算，见 BUG-052。 [详情](#bug-045)                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| BUG-048 | 缺陷 | teammate 任务通知被 ack 但未执行，slot 长时间静默（本次 69 分钟）                               | 高     | fixed（fork.12 待真机验证）                                    | 任务通知触发的 turn 只输出旧任务总结（无工具调用），batch terminal 后 `message_awaits_start` 失效、watchdog 静默；直到 IdleTimeout 杀进程 + 手动消息才恢复。 AionCore `5ad35261`（受理判据改为执行后确认）。 [详情](#bug-048)                                                                                                                                                                                                                                                                                                                                                                                        |
| BUG-046 | 缺陷 | 团队消息 steer 未在入队时机触发，忙时排队数十秒不插队                                           | 中     | fixed（fork.12 待真机验证）                                    | fork.10 实测忙时消息排队 46 秒才插队；steer 判定在 batch 执行期，晚于入队。AionCore `9f4ce944` + `7022c169`，前端 `659375e1d`（steered 展示）；`3630a8d2a` 为 fork.10 构建提交。 [详情](#bug-046)                                                                                                                                                                                                                                                                                                                                                                                                                    |
| BUG-047 | 缺陷 | 渠道会话后续 turn 不回推（orphan turn 无 origin、relay 未挂 delivery port）                     | 高     | fixed（fork.12 待真机验证）                                    | 飞书首条回复可回推，后续 CLI 自发 orphan turn（无 claim/origin→Rest）不回推；投递闸门要求 `origin == External`，orphan relay 未挂 `turn_delivery` port。 AionCore `e275a7e6` + `e0862997`（P5-162 实现）。 [详情](#bug-047)                                                                                                                                                                                                                                                                                                                                                                                          |
| REQ-026 | 需求 | 团队消息互通需程序保证「已受理」通知，Lead 不应靠轮询确认                                       | 高     | fixed（残余见详情）                                            | 指派/发消息后目标进入处理时无受理事件，Lead 只能靠 await_started_ms、agentStatus 或文件变化猜测。 [详情](#req-026)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| REQ-027 | 需求 | 输入时用 `@` 艾特/引用某个会话，团队会话也应可用                                                | 中     | open                                                           | 现有 `@` 是文件提及、`@@` 是会话引用，但 `@@` 在团队会话被禁用（spec §9.2）；用户希望在团队里也能 @ 会话。语义待确认。 [详情](#req-027)                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| REQ-028 | 需求 | 同一次提问支持多条回复/分条推送（渠道会话）                                                     | 高     | fixed（待真机验证）                                            | AionCore `1b7ef8d1`（本地未推送）：开关 `AIONUI_CHANNEL_SEGMENTED_DELIVERY` 默认关、单轮上限 8 段；P5-213 实跑 outbound/stream_relay/channel_segments/segmented_delivery/message_service 全过。已知限制：入站 `SegmentBreak` 仅在抑制 workflow result 时产生。fork.17 已含。 [详情](#req-028)                                                                                                                                                                                                                                                                                                                        |
| REQ-029 | 需求 | 团队协作规范模板化：Lead 只协调/派工并行/派活确认/QA 独立验收可复用                             | 中     | deferred（暂缓）                                               | 角色提示已内置在 `aionui-team-prompts`（Lead/Teammate 共享），缺角色分级、可覆盖与建团队模板入口；建议产品级团队角色模板。 2026-12-10 用户决策：暂不实现，能力不足；调研报告已留档，重启时先读该报告。 [详情](#req-029)                                                                                                                                                                                                                                                                                                                                                                                              |
| REQ-030 | 需求 | 助手规则运行期编辑，已有会话下一轮生效                                                          | 高     | fixed（后端 9 条 + 前端 14 条测试通过，真机未验）              | AionCore `c923c182`（listener 串行锁 + snapshot.rules_content + 重建上报）+ AionUi `a741b347c`（端点 hook、徽标、内置助手只读说明）；后端 9 条定向测试 + 前端 3 文件 14 passed。 [详情](#req-030)                                                                                                                                                                                                                                                                                                                                                                                                                    |
| BUG-035 | 缺陷 | 点击文档内锚点链接会弹出登录窗口，应页内滚动                                                    | 中     | fixed（待打包实测）                                            | 预览与聊天都把 `#bug-022` 这类 hash 链接当外链：预览渲染 `target=_blank`、聊天调 openExternal，结果弹出登录页。 [详情](#bug-035)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| BUG-049 | 缺陷 | aionrs 会话输入框不显示上下文用量，指示器只挂在 ACP 侧                                          | 中     | verified                                                       | 帧类型消费错位：后端先发 `acp_context_usage` 帧再 Finish，Finish 不带 usage；旧前端只在 `finish` 读 input_tokens。前端 `f27b57be4` 新增该帧消费与 extra 快照。用户 2026-12-11 在 fork.15 真机确认通过（MT-061 passed）。父问题 BUG-037。 [详情](#bug-049)                                                                                                                                                                                                                                                                                                                                                            |
| BUG-050 | 缺陷 | 团队页成员状态圆点显示灰色，但成员实际在工作                                                    | 高     | verified                                                       | fork.14 真机确认圆点即时变绿；QA 验证 REST 7/7 成员带 status、与 CLI 同源、`team.agentStatusChanged` 有 info 日志（P5-190）。 AionCore `07e96a3f` + AionUi `6861ecbd6`。 [详情](#bug-050)                                                                                                                                                                                                                                                                                                                                                                                                                            |
| BUG-051 | 缺陷 | buildWithBuilder 单测在 EPERM 时删除真实 out/ 且不恢复备份                                      | 高     | fixed                                                          | `96a5134ff`：测试改用临时构建根（新增 `AIONUI_BUILD_OUT_DIR`，未设置时生产路径不变），不再 rename/rm 真实 out；vitest 12 passed，真实 out/ 指纹 before=after `248:1796998138702.008`。 [详情](#bug-051)                                                                                                                                                                                                                                                                                                                                                                                                              |
| BUG-052 | 缺陷 | aionrs 压缩后用量指示器不下降（协议 Usage 只含 input/output/cache）                             | 中     | fixed（待真机验证）                                            | AionCore `390a4f06`：帧 `used=context_usage`、`size=Some(context_window)`，零门控已调整；lib 1037 + 505 passed，clippy/fmt 通过。真机验证点见详情。 [详情](#bug-052)                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| BUG-053 | 缺陷 | aionrs Spawn 子代理绕过审批与工作区约束                                                         | 高     | open                                                           | 子代理 `auto_approve=true`（`spawner.rs:72,154`），工具注册用无界 `WriteTool::new(None)`/`EditTool::new(None)`（`:208-209`）；Spawn 一次审批后子代理写文件既无审批也无 workspace 边界。需 aionrs v0.2.17 修复。 [详情](#bug-053)                                                                                                                                                                                                                                                                                                                                                                                     |
| REQ-031 | 需求 | 行内文件/目录路径右键菜单增加「复制路径」「复制相对路径」                                       | 中     | verified                                                       | 用户 2026-12-11 真机核实：复制路径/复制相对路径均正常。实现 `7d0735945`，建档 `521438844`。 [详情](#req-031)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| REQ-032 | 需求 | 内置联网搜索 MCP（websearch v0）：`web_search` / `web_fetch` + 后端降级链                       | 高     | 已实现待验证                                                   | AionUi 本地 `b29aeba39..d63503288`（9 提交，websearch v0）+ 复核修复 `163eb7600`/`3a28e5e6e`/`ae0b76d0f`/`3cedcb99d`/`f1590b32f` + 死锁修复 `becb0768b` + 中止契约 `b36ee44d5`；9 files / 60 passed，tsc exit 0。代码事实 + 单测，**未真机验证**（P5-224）。 [详情](#req-032)                                                                                                                                                                                                                                                                                                                                        |
| BUG-054 | 缺陷 | 团队邮箱 read_unread_and_mark 并发 database is locked（上游 #4359）                             | 高     | fixed（单测验证，真机待验）                                    | 上游 #4359；`8ed4fecf`：`crates/aionui-db/src/repository/sqlite_team.rs:204` 显式 `BEGIN IMMEDIATE`（注释 `:197-203`），read+mark 原子；未真机复现并发。 [详情](#bug-054)                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| BUG-055 | 缺陷 | 微信渠道把文件发送协议当纯文本发出（上游 #4331，已并入 BUG-087）                                | 高     | duplicate                                                      | 重复条目，主条目见 [BUG-087](#bug-087)。上游 #4331；`crates/aionui-channel/src/plugins/weixin/plugin.rs:155-166`（只取 `message.text`，无媒体上传）；事实（代码已核对；未复现）；建议：补媒体上传与文件消息发送。 [详情](#bug-055)                                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-056 | 缺陷 | 飞书语音转文字（post 富文本）被丢弃（上游 #4362）                                               | 高     | fixed（单测验证，真机待验）                                    | 上游 #4362；`4ae258d5`：`crates/aionui-channel/src/plugins/lark/plugin.rs:931-940` 新增 `"post"` 分支，`post_to_plain_text:840`；测试 `extract_post_content_returns_plain_text:1157`；未真机复现。 [详情](#bug-056)                                                                                                                                                                                                                                                                                                                                                                                                  |
| BUG-057 | 缺陷 | 团队成员忽略助手固定权限，默认 YOLO/Full Access（上游 #4356）                                   | 高     | fixed（单测验证，真机待验）                                    | 上游 #4356；`2f807511`：`crates/aionui-team/src/provisioning.rs:252` `fixed_assistant_permission`，调用 `:691,727,824`；无 fixed 时保持 full-auto（对照测试）；真机未验。 [详情](#bug-057)                                                                                                                                                                                                                                                                                                                                                                                                                           |
| BUG-058 | 缺陷 | Windows claude.cmd 只把助手规则首行传给 Claude（上游 #4296）                                    | 高     | fixed（单测验证，真机待验）                                    | 上游 #4296；`cf622a7b`：`crates/aionui-ai-agent/src/session_agent.rs:2826` 传 `cli_program`，`feature_flags.rs` 三态；Windows `.cmd` 默认启用首条注入；真机未验。 [详情](#bug-058)                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-059 | 缺陷 | 删团队后成员 ACP 进程成孤儿；Hermes 队友缺 AIONUI\_\* 环境变量（上游 #4250）                    | 高     | fixed（单测验证，真机待验）                                    | 上游 #4250；P5-255 修复 `951a822f`：`remove_team` 全程持 `add_agent_locks`（`service.rs:885-892`）、删除失败兜底 kill（`:901-921`）、删后 sweep（`:924-940`）；RED 2 + 回归 2，lib 546 + 集成 274 passed（提交记录）；环境变量：5 个变量足够，`SLOT_ID/AGENT_ID` 非 CLI 契约要求（`team_capabilities.rs:26`），Hermes shell 缺变量另归 BUG-065/#4267。 [详情](#bug-059)                                                                                                                                                                                                                                              |
| BUG-060 | 缺陷 | 成员执行中被移除后 run 永久 running（上游 #4279）                                               | 高     | fixed（默认开启；单测验证，真机待验）                          | 上游 #4279；`8c26777c` 接上 `cancel_work_for_removed_slot`，`f0bc0e77` 默认开启（`feature_flags.rs:86-91`：None→true，仅 0/false/no/off 关闭）；`service.rs:1124-1130` 移除前终态化并记 info；947 passed（Lead 实跑）；真机未复现。 [详情](#bug-060)                                                                                                                                                                                                                                                                                                                                                                 |
| BUG-061 | 缺陷 | 团队 agent 约 30 分钟后僵尸：进程活、注册表空、Stop 无效（上游 #4374）                          | 高     | fixed（单测验证，真机待验）                                    | 上游 #4374；P5-261 修复 `1558d9fc`：idle scanner 每轮按活跃会话对账旧注册表并回收身份匹配的孤儿（`process_registry.rs:148-225`）；根因是 `kill_and_wait` 先删内存记录、ACP kill 结果被 `let _=` 吞掉（`task_manager.rs:414`、修复前 `agent.rs:1691`）；现 kill 失败重注册 task、消息超时两分支补 warn（`session.rs:2426-2445`）；agent lib 1052 / team lib 546 passed（Lead 实跑，未重跑）；真机未复现。 [详情](#bug-061)                                                                                                                                                                                            |
| BUG-062 | 缺陷 | 刷新用量仪表盘触发 ensure 风暴，TeamMcpRebuild 杀掉运行中回合（上游 #4352）                     | 高     | fixed（单测验证，真机待验）                                    | 上游 #4352；P5-253 修复 `24594144`：reserve 跳过 Running、attach kill 前二次校验、cleanup 跳过活跃回合、显式 restart 走 `attach_member_runtime_restart`（`session.rs:2779-2843`、`service.rs:1681-1697,1883-1897,2787`；attach kill 在 `provisioning.rs:560-567`）；RED 2 条 + 回归 2 条，lib 542 + 集成 274 passed；「仪表盘触发 ensure」本地未证实；已知限制：脏 Running 阻塞自动重建，需手动 restart。 [详情](#bug-062)                                                                                                                                                                                           |
| BUG-063 | 缺陷 | API 重试日志写入聊天历史，导致会话永久冻结（上游 #4259）                                        | 高     | open                                                           | 上游 #4259；AionCore 源码未找到 `Retrying (attempt` 字符串（事实）；疑在 aionrs/CLI 适配层；推断（未复现）；建议：重试状态只做临时 UI，禁止写入历史。 [详情](#bug-063)                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| BUG-064 | 缺陷 | 升级重装后 MCP/模型配置丢失（上游 #652）                                                        | 中     | open                                                           | 上游 #652；未定位（安装器/升级路径未核对）；推断（版本关系；未复现）；建议：复现一次升级，核对 userData/DB 迁移与保留。 [详情](#bug-064)                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| BUG-065 | 缺陷 | 会话内 client terminal 不带 AIONUI\_\*，$AIONUI_HELPER_BIN 为空（上游 #4267）                   | 中     | fixed（单测验证，真机待验）                                    | 上游 #4267；P5-268 修复 `f805debf`：terminal spawn 修复前只写 `params.env`、不继承 agent 的 `AIONUI_*`；现 `TerminalRegistry` 保存 `inherited_env`（`terminal.rs:96,114-123`），spawn 先注入继承值再写显式 env（`:167-174`），`conversation_runtime_env` 只保留 5 个变量并过滤 provider 密钥（`types.rs:113-130`）；接线 `acp.rs:190`、`agent.rs:282`；ai-agent lib 1055 passed（Lead 实跑）；真机 config 未验。 [详情](#bug-065)                                                                                                                                                                                    |
| BUG-066 | 缺陷 | Antigravity 把整段 prompt 作为 argv，超 32767 字符 spawn 失败（上游 #4294）                     | 中     | fixed（单测验证，真机待验）                                    | 上游 #4294；`7faa11b1`：`argv.rs` `ARGV_LENGTH_LIMIT=30000`、`ArgvTooLong`、`ensure_argv_fits`，`conn.rs:706` spawn 前校验并映射 `BackendError::Transport`；不截断；625 passed（Lead 实跑）；agy stdin 契约未验证。 [详情](#bug-066)                                                                                                                                                                                                                                                                                                                                                                                 |
| BUG-067 | 缺陷 | 团队会话 MCP auto 默认不注入；工具调用 2-3ms 秒败（上游 #4307）                                 | 中     | fixed（单测验证，团队端到端未复验）                            | 上游 #4307；P5-303 修复 `53d17885`：`auto` 无偏好行时回退 `default_mcp_ids`，显式空 `Some("[]")` 仍为空，`fixed` 不变；普通会话与团队 attach 共用 `resolve_effective_assistant_mcp_ids`（`service.rs:6202-6216`，调用点 `:1796`/`:5736`）。新增 4 条 auto/fixed 用例，conversation 12 passed（Lead 实跑，本次回填未重跑）；团队端到端未复验。 [详情](#bug-067)                                                                                                                                                                                                                                                       |
| BUG-068 | 缺陷 | Windows 自带 npm 11.6.1 残缺，所有 npx agent 启动失败（上游 #4310）                             | 中     | open                                                           | 上游 #4310；未定位（打包 managed node 产物未核对）；推断（fork 自建包是否复用同一产物未验证）；建议：打包后校验 npm 文件数与 `npx --version` 冒烟。 [详情](#bug-068)                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| BUG-069 | 缺陷 | 最终回复不显示，仅显示 Cache full miss: TtlExpiry（上游 #4314）                                 | 中     | open                                                           | 上游 #4314；AionCore 源码无该字符串（事实）；来自 aionrs；v0.2.16 是否已修未验证；事实（字符串不在 AionCore）+ 推断（aionrs 侧根因）；建议：在 aionrs 侧定位 TTL/cache 事件与最终文本投放。 [详情](#bug-069)                                                                                                                                                                                                                                                                                                                                                                                                         |
| BUG-070 | 缺陷 | Windows 团队模式 Allow Always 对 team_read_messages 反复弹窗（上游 #4316）                      | 中     | open                                                           | 上游 #4316；未定位（allow-always 持久化键是否含 MCP 工具与会话维度未核对）；推断（未复现）；建议：复现并检查 allow-always 记忆键覆盖范围。 [详情](#bug-070)                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| BUG-071 | 缺陷 | Antigravity 队友有输出但投递 Leader 三次失败后被挂起（上游 #4322）                              | 中     | open                                                           | 上游 #4322；未定位（与 BUG-048 投递确认链路部分重叠）；推断（未复现）；建议：查投递确认与重试状态机，统一可见输出/工具/投递状态。 [详情](#bug-071)                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| BUG-072 | 缺陷 | Codex 子智能体完成被当父回合结束，Team 面板持续运行（上游 #4338）                               | 中     | fixed（单测验证，真机待验）                                    | 上游 #4338；根因（事实）：reader 的终态标志是连接级，收到任意 `turn/completed`/`thread/status/changed` 都直接结束当前回合，未比对 `params.threadId` 与绑定线程，子智能体终态因此提前关闭父回合。修复 AionCore `9c9bb837`：`codex_conn.rs:1776-1793` 外来终态扣留、仅作 EOF 兜底（debug 日志 `codex: ignored a terminal from a non-bound thread`），新增 3 条回归测试；CLI 侧无本地抓包，真机 Codex 团队未复验。 [详情](#bug-072)                                                                                                                                                                                     |
| BUG-073 | 缺陷 | Windows 重启后模型/CSS/历史消失；主库完好但 WAL 视图不一致（上游 #4339）                        | 中     | fixed（单测验证，真机待验）                                    | 上游 #4339；`8eca7738`：启动 `run_startup_check`（quick_check→integrity_check、`wal_checkpoint(TRUNCATE)`、损坏写 `startup-backup-<ms>` 后拒绝启动；`AIONUI_DB_STARTUP_CHECK` 默认开）；`database.rs:315`；768 passed（Lead 实跑）；真实损坏未复现。 [详情](#bug-073)                                                                                                                                                                                                                                                                                                                                                |
| BUG-074 | 缺陷 | Qoder/ACP 多成员团队 TEAM_RUNTIME_NOT_READY、排队失败（上游 #4343）                             | 中     | open                                                           | 上游 #4343；P5-299 只读：代码层未见确定缺陷。`TEAM_RUNTIME_NOT_READY` 仅由 `routes.rs:61-67` 映射；非排队发送在成员 runtime 非 Ready 时返回（`service.rs:2789-2802`），`allow_queued` 跳过该闸门并走 ensure+attach（`:2762-2765,2804+`）；attach 失败另映射 `TEAM_MEMBER_RUNTIME_FAILED`（`routes.rs:68-83`）。需真机：409 响应体、成员 snapshot、Qoder/ACP stderr。 [详情](#bug-074)                                                                                                                                                                                                                                |
| BUG-075 | 缺陷 | 网格视图不显示成员权限请求，运行卡住（上游 #4357）                                              | 中     | fixed（单测验证，真机待验）                                    | 上游 #4357；P5-353：并行列常驻挂载，权限帧到达后无二次回填（`usePendingConfirmationsRecovery.ts` 只在 mount 拉 `confirmation.list`、只监听 remove）。修复 `d154cc1d6`：监听 `message.stream` 的 `permission/acp_permission/ask` 帧，按 conversation 过滤后重拉 list，按 call_id 去重回填；tab `‼️` 角标可点击，切到该成员 single 视图。复发：并行视图新权限请求出现 ≥2s 仍无权限卡；或角标点击后未进入该成员单聊。 [详情](#bug-075)                                                                                                                                                                                  |
| BUG-076 | 缺陷 | ACP turn 在 agent 未 idle 时提前释放，后续 empty_response（上游 #4399）                         | 中     | fixed（direct-Session；单测验证，真机待验）                    | 上游 #4399；P5-266 修复 `dac6543f`：release claim 前 `wait_for_background_drain`（100ms 轮询、30s 上限、超时 warn），`live_background_tasks()` 默认 0（`agent_task.rs:64-67`），direct-Session 覆写（`session_agent.rs:2004`）；legacy ACP 未覆写，对本路径不生效。RED 2 + 基线 1，conversation lib 508 passed（Lead 实跑）；6–23ms 空回合真机未复现。 [详情](#bug-076)                                                                                                                                                                                                                                              |
| BUG-077 | 缺陷 | 自定义 provider 显式 Vision=Enabled 但图片未发给模型（上游 #4315）                              | 低     | open                                                           | 上游 #4315；未定位（image_input 能力解析链未核对）；推断（未复现）；建议：核对 capability override 是否传到 image_input resolver。 [详情](#bug-077)                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| BUG-078 | 缺陷 | Windows Antigravity hooks.json 转义错误，被迫用 YOLO（上游 #4317）                              | 低     | open（补测已补，Windows 真机待验）                             | 上游 #4317；P5-294/P5-301：生成层未见确定转义缺陷，`serde_json` 序列化 + 命令加引号（`antigravity_hook.rs:101-110`）；`109d882e` 补 Windows 盘符含空格/中文/verbatim 盘符+UNC 4 条 round-trip 测试，并在格式化边界剥离 `\\?\` 前缀（`:122-143`），否则 cmd.exe 无法启动。真机执行待验。 [详情](#bug-078)                                                                                                                                                                                                                                                                                                             |
| BUG-079 | 缺陷 | Pi 用 scoop shim 安装后被判定不可用（上游 #4329）                                               | 低     | open                                                           | 上游 #4329；未定位（agent 探测的 PATH/shim 解析未核对）；推断（未复现）；建议：探测识别 scoop shim/包装器，或允许用户手选路径。 [详情](#bug-079)                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| BUG-080 | 缺陷 | aionui-browser CDP bridge 先回 setAutoAttach 再发 attachedToTarget，MCP 看到 0 页（上游 #4344） | 低     | fixed（单测验证，真机待验）                                    | 上游 #4344；P5-289 修复 `9686aab7b`：`CdpDecision.emitBeforeReply` 仅浏览器级 setAutoAttach 置 true，先 emit `attachedToTarget` 再 reply（`cdpTargetProtocol.ts:83,215,299-352`）；帧顺序与 announce-once 收进 `buildOutboundFrames`，`cdpBridge.ts:221` 只序列化；其他 reply-and-emit 顺序不变。依据 Chromium `target_handler.cc`（`Session::Attach` 内同步 `AttachedToTarget`，`sendSuccess` 之后才跑）+ puppeteer 24.36.1 `TargetManager.initialize()`；RED 4 failed → GREEN 38 passed（本次实跑）；真机未验。 [详情](#bug-080)                                                                                   |
| BUG-081 | 缺陷 | ACP session/load 把全部历史以当前时间重复入库并刷屏（上游 #4383）                               | 低     | verified-clean（本地已静默，无代码改动）                       | 上游 #4383；本地核对已静默：旧 ACP `load_session` 持 `ReplaySuppressionGuard`（`protocol/acp.rs:309,589-605`），flag 期间跳过 UI 广播、保留元数据（`:680-693`）；直连 Session Resume 设 `pending_resume_sid`（`acp_conn.rs:785-799`），回放期间不 `emit`（`:1072-1090`），load 响应关闭窗口（`:1363-1368`）；测试实跑 1+3 passed（后端记录，未重跑）；剩余风险：CLI 若在 load 响应后才发回放帧会漏（未验证，不猜测）。 [详情](#bug-081)                                                                                                                                                                              |
| BUG-082 | 缺陷 | 团队内切模型后下一轮仍用旧模型（上游 #4392）                                                    | 低     | fixed（单测验证，真机待验）                                    | 上游 #4392；P5-264 修复 `9a7b5f0e`：agy `SetModel` 修复前空操作却 advertise true（`conn.rs:156`、修复前 `:982-986`）；对话层乐观写 override 回读判 Observed（`session_agent.rs:1836,1859-1877`），spawn 仍用 build seed（`conn.rs:674`）。现 `effective_model()` 优先 live `model_override`，SetModel 写入并 emit `ConfigChanged`（`conn.rs:635-645,997-1020`）；session lib 617 passed（Lead 实跑）；只影响 agy；真机未验。 [详情](#bug-082)                                                                                                                                                                        |
| BUG-083 | 缺陷 | steer 已在本回合消费仍挡住 60% 压缩咨询（`user_input_during_turn` 语义偏差）                    | 中     | fixed（单测验证，真机待验）                                    | P5-238 诊断 + P5-240 修复 AionCore `6b5260d7`（lifecycle pending 计数替代 `user_input_during_turn`，`compact_policy.rs` 增加 skip 原因日志）；RED 2 条失败（`left:1 right:0` / `consultation was not dispatched`），GREEN `aionui-ai-agent --lib` 1044 passed；真机未复验。 [详情](#bug-083)                                                                                                                                                                                                                                                                                                                         |
| BUG-084 | 缺陷 | 聊天内点击 Markdown 相对链接弹出空白 AionUi 窗口（不预览、不调系统程序）                        | 中     | fixed（单测验证，真机待验）                                    | 相对链接未被本地分类器识别（`normalizeLocalFileHrefToPath` 只认 file:/绝对路径），落入 `<a target=_blank>`；全仓无 setWindowOpenHandler，Electron 默认为新 URL 开 BrowserWindow → 白屏。`5edbd7837` 新增 `classifyMarkdownLink` 按文档目录解析并改走应用内预览/明确提示。 [详情](#bug-084)                                                                                                                                                                                                                                                                                                                           |
| BUG-085 | 缺陷 | 清空 teammate 上下文后 UI 仍显示旧上下文占用（seed 把旧 usage 灌回新会话）                      | 中     | fixed（单测验证，真机待验）                                    | 用户 2026-12-12 14:49 实测：team_clear_agent_context 返回 completed，session_id e81078d1→6e19a8a5（后端会话已重建），但 06:49:34Z 日志 `compact: seeded context usage from persisted runtime state percent=Some(78)`，DB `context_usage={used:777783,size:1000000}` 未清除。 [详情](#bug-085)                                                                                                                                                                                                                                                                                                                        |
| BUG-086 | 缺陷 | 成员工具执行期间团队状态显示 idle（右侧成员圆点灰、左侧团队图标不转圈）                         | 中     | fixed（单测验证，真机待验）                                    | P5-247 只读定位：团队状态只在 `crates/aionui-team/src/scheduler/state.rs:7-20` 写入；16:13 实测 `team_members` status=idle，同期 cargo/rustc 16:13:01、会话 8bc0fec8 16:13:02 进度 text；该工具执行在 CLI-initiated orphan turn（08:12:49 `background stream: CLI-initiated turn started claimed:false`，turn_023fecf3 08:13:03 Finish）中，不走团队调度器。 [详情](#bug-086)                                                                                                                                                                                                                                        |
| BUG-087 | 缺陷 | 微信文件发送仅文本出站、入站媒体被丢弃（上游 #4331，评估待排期）                                | 中     | 已评估待排期                                                   | 上游 #4331（与 BUG-055 同源；P5-260 评估）：出站只发 text（`weixin/plugin.rs:155-166`、`api.rs:183-219`），入站纯媒体被丢（`plugin.rs:341-343,365`），`UnifiedOutgoingMessage` 媒体字段全仓无 `Some` 构造；AionCore 无 ilink 媒体实现（`getuploadurl` 等三字段零命中）。结论：可做，需 ilink 媒体链路 + aes/md-5，7–8 文件/15–20 测试，协议无官方文档，风险中高。 [详情](#bug-087)                                                                                                                                                                                                                                   |
| BUG-088 | 缺陷 | agent 已 idle 但 UI 仍显示「正在处理中…」且计时持续增长                                         | 中     | fixed（单测验证，真机待验）                                    | P5-271 记录；2026-12-12 会话 811124ce 回合 20:48:55 已 Finish/claim released/batch terminal/slot quiescent，DB idle，UI 仍「正在处理中…（137 分 14 秒）」。P5-272 修复 `9642bb2d2`：残留 run 抑制（teamSendRuntime）、团队对账去 activeRun 短路 + 30s 心跳（useTeamRunView）、非团队 30s is_processing 复核（useAcpMessage）；单测 142 passed（Lead 实跑）；真机未复验。 [详情](#bug-088)                                                                                                                                                                                                                            |
| BUG-089 | 缺陷 | /compact 被 aioncore 重启中断且无重试（60–70% 压缩未生效）                                      | 中     | fixed（单测验证，真机待验）                                    | P5-273 定位 + P5-275 修复 `d25bbadb`：14:16:07 `/compact`（compact-1797084967745）仅 Queued→Started、无 Completed；aioncore 重启带走 CLI。修复：`pending_compact` 落 `$.runtime.pending_compact` 兄弟键，启动 `resume_pending_compact` 仅 attempts=0 重排一次；latch 按 usage 效应置位，静默失败同区间重试≤2；日志补 phase/percent/elapsed/msg_id。测试 1725 passed/fmt/clippy 通过（Lead 实跑）；真机重启未验。 [详情](#bug-089)                                                                                                                                                                                    |
| BUG-090 | 缺陷 | 附件图片缩略图比例丢失（宽/高图被拉伸或裁切；上游 #4277）                                       | 低     | fixed（单测验证，真机视觉待验）                                | 上游 #4277；`bc5a7a404`：Arco `Image` 的 className/width/height 落在 wrapper（`Image/image.js:180-181`），内层 `<img>` 只带 `arco-image-img` 与宽高属性，原 `object-cover` 作用在 wrapper 上无效，内层按默认 `object-fit:fill` 变形；改用 `[&_img]:object-contain` 命中内层，外框加 `bg-3`。新增 `FilePreview.dom.test.tsx:43-108` 4 条（Lead 报告实跑，本次未重跑）。 [详情](#bug-090)                                                                                                                                                                                                                              |
| BUG-091 | 缺陷 | 开机启动关闭后开关弹回开启（上游 #4281）                                                        | 低     | fixed（单测验证，Windows 真机待验）                            | 上游 #4281；`289b16a8a`：`getStartOnBootStatus` 原用 `openAtLogin \|\| executableWillLaunchAtLogin`（后者忽略 args，任意参数随登录启动即为 true），且关闭时仍传 `enabled:true`；现只认 `openAtLogin`，Windows `enabled` 跟随开关（`applicationBridge.ts:64-68,92-104`）。新增 `startOnBoot.test.ts` 3 条（Lead 报告实跑，本次未重跑）。 [详情](#bug-091)                                                                                                                                                                                                                                                             |
| BUG-092 | 缺陷 | 权限选择器缺少 Claude auto 模式（上游 #3864）                                                   | 低     | fixed（单测验证；AionCore `6420a61e`）                         | 上游 #3864；旧逻辑因 `system.init` 不带 `supportsAutoMode` 而故意不 advertise auto，但 `claude --help` 2.1.337 的 `--permission-mode` 仍列 auto；现 picker 追加 `{id:"auto",name:"Auto",description:None}`（无批准来源，描述留空，`adapter/claude.rs:158-194`），spawn 白名单与转发不变；新增 2 条测试。 [详情](#bug-092)                                                                                                                                                                                                                                                                                            |
| BUG-093 | 缺陷 | 助手头像上传后不显示（保存本地路径、展示层拒绝；上游 #4265）                                    | 中     | fixed（单测/E2E 覆盖；真机待验）                               | 上游 #4265；原断点：`AssistantEditorSections.tsx:239` 保存本地绝对路径，`assistantUtils.ts:39` 拒绝本地路径。修复：AionCore `fa41dc75` 新增 `POST /api/assistant-avatars`（magic bytes 判 PNG/JPEG/WebP/GIF、2 MiB 上限 413、按 user 分桶 staging、24h TTL），保存时校验归属并复制到托管头像目录、删除 staging；`03641245` 补路由 E2E；前端 `6820ab507` 改 staging 上传 + 失败回滚 + 取消清理。`resolveAvatarImageSrc` 仍拒绝本地路径，但保存值已是 `/api/assistant-avatars/...` 或托管 URL。 [详情](#bug-093)                                                                                                       |
| BUG-094 | 缺陷 | 自定义 Anthropic provider 无法附加 HTTP 头（上游 #4284）                                        | 中     | open（依赖 aionrs）                                            | 上游 #4284；AionCore 只透传 compat 的 max_tokens/openai_api_mode/api_path 等字段（`manager/aionrs/agent.rs:46-57,219-225`）；aionrs v0.2.16 `ProviderCompat` 无自定义头字段（`aion-config/src/compat.rs:12-59`），provider 头硬编码（`aion-providers/src/transport.rs:127-130`，`headers` 仅属于 MCP 配置 `config.rs:61-62`）。需 aionrs 先支持。 [详情](#bug-094)                                                                                                                                                                                                                                                   |
| BUG-095 | 缺陷 | `bg-bg-*`/`border-border-*` 不产 CSS，背景与边框静默失效                                        | 低     | fixed（静态替换；真机视觉未验）                                | 本仓 UI；color token 是 `base`+裸数字键 `1..10` 与 `b-*`（`uno.config.ts:30-56`），没有 `bg`/`border` 键，故 `bg-bg-*`/`border-border-*` 无 CSS。`a76825d9f` 替换 31 文件 66 处背景类，`b9ff530c3` 替换 42 文件边框/宽度类；残留 `rg "bg-bg-\|border-border-" packages/desktop/src` = 0（本次实跑）。 [详情](#bug-095)                                                                                                                                                                                                                                                                                               |
| BUG-096 | 缺陷 | 上传 50 个文档后界面卡死（上游 #4264）                                                          | 中     | fixed（单测验证，真机未复现）                                  | 上游 #4264；P5-311 定位：附件列表不虚拟化、每个 chip 各发 `/api/fs/metadata`、上传严格串行且完成前只转圈；无 O(n²)。修复 `688190b33`：`HorizontalFileList` 去掉 `children` 依赖改 ResizeObserver + MutationObserver，`FilePreview` 复用 `size`/上传缓存，`FileService` 4 并发上传逐个回填；`9e30d707f`：图片缩略图 IntersectionObserver 懒加载 + 并发 3 + 卸载/离屏 abort（`imageBase64Queue.ts`）。 [详情](#bug-096)                                                                                                                                                                                                |
| BUG-097 | 缺陷 | Kimi(ACP) TodoList 不渲染卡片、堆在 View Steps（上游 #4266）                                    | 低     | fixed（单测验证；ACP 帧未抓）                                  | 上游 #4266；P5-313 定位：ACP todo 以 tool call 到达，`map_tool_call_content` 无特判，`MessageList` 把 `acp_tool_call` 归入 `tool_summary`（View Steps）。修复 `3e1f7ede`：识别 `rawInput.todos`（回退 title 含 todo/set_todolist）→ 发 `Plan` 事件并记住 tool_call_id 抑制配对更新；Claude 直连特判不变。ACP 线上帧形状仍为推断（基于 Kimi 原生 wire）。 [详情](#bug-097)                                                                                                                                                                                                                                            |
| BUG-098 | 缺陷 | 生成的图片不在聊天中显示（上游 #4268）                                                          | 中     | fixed（单测验证，真机待验）                                    | 上游 #4268；P5-322 定位：内置图片生成 MCP 只回文本，ACP/Session 工具结果里的 image content 不产生可渲染路径，assistant 消息不解析附件标记。修复 `0570e9f83`：`imageGenCore` 追加 `[[AION_FILES]]` + 生成图片绝对路径，MCP 返回该文本；`fileMarker.parseAssistantImageMarker` 仅识别图片扩展，`MessageText` 在 assistant 消息解析并只渲染 workspace 内路径，workspace 外路径并回文本。 [详情](#bug-098)                                                                                                                                                                                                               |
| BUG-099 | 缺陷 | 创建团队后不能更换 Leader（上游 #4269）                                                         | 中     | fixed（单测验证，真机待验）                                    | 上游 #4269；P5-319 定位：Leader 是角色标记 + `lead_agent_id`，无更换写路径。修复 AionCore `ae1bb7f7`：`PATCH /api/teams/{id}/agents/{slot_id}/role`，`change_leader` 一次写 agents+lead_agent_id、同步内存 slot、重注入双方 role prompt、写 mailbox 通知，活动 run/attach 中拒绝（`TEAM_MEMBER_BUSY`/`TEAM_ALREADY_LEADER`/`TEAM_MEMBER_REMOVING`）；前端 `e29dd5035` 菜单与提权、`10109acab` 错误码分类。 [详情](#bug-099)                                                                                                                                                                                          |
| BUG-100 | 缺陷 | 内存占用高、后台 CLI/aionrs 不退出（上游 #333）                                                 | 中     | fixed（单测验证，真机待验）                                    | 上游 #333；P5-317 定位：`collect_idle` 只回收 `AgentType::Acp`，aionrs（引擎+每会话 MCP managers）与 Antigravity 任务永不被空闲回收。修复 `4b4ec5a1`：回收类型扩为 `Acp \| Aionrs \| Antigravity`，仍要求 Finished/仅 warmup、超过阈值、无 live background、无 active lease；Running 仍受保护。 [详情](#bug-100)                                                                                                                                                                                                                                                                                                     |
| BUG-101 | 缺陷 | 发送键不可配置（上游 #3668）                                                                    | 低     | fixed（单测验证）                                              | 上游 #3668；修复 `f183f7970`：新增 `chat.sendKey: 'enter' \| 'ctrlEnter'`（默认 `enter` 保持原行为），`useChatSendKey` 读配置，`useCompositionInput` 按设置决定 Enter 发送或换行，触屏/移动端固定 Enter 换行、按钮发送；系统设置页提供选项。 [详情](#bug-101)                                                                                                                                                                                                                                                                                                                                                        |
| BUG-102 | 缺陷 | 聊天搜索已有入口但命中面过宽、无 FTS/过滤（上游 #4283）                                         | 中     | fixed（单测/门禁通过，真机未验）                               | 上游 #4283；P5-326 评估：`GET /api/messages/search` 原为 `LIKE '%kw%'` 全扫、无 FTS5、无会话/类型/隐藏过滤、关键词无上限。修复 AionCore `1402e2bf`：query 增加 `conversation_id`/`types`（CSV）/`include_hidden`，默认只查 `text/user/assistant` 且排除 hidden，关键词 >200 字符返回 400，COUNT 与分页共用 WHERE，user 隔离不变；新增 t9_8–t9_11 四条测试。未做：FTS5、真实库耗时、前端联调（默认过滤自动生效）。 [详情](#bug-102)                                                                                                                                                                                   |
| BUG-103 | 缺陷 | 工具结果里的图片不显示（截图/图表/生成文件）                                                    | 中     | fixed（单测验证，真机 CLI 未验）                               | 工具 image content 在两条通道被丢：ACP `map_tool_call_content` 只保留 Text；直连 `acp_conn` 解出 Image 但 `session_agent::tool_result_text` 只拼 Text。修复 AionCore `5c7c934a`：新增 `ToolImageStore` 落盘 `<workspace>/.aionui/tool-images/`（png/jpeg/webp/gif、≤10 MiB、不覆盖），ACP 写 `raw_output.image`、直连写 `ToolCallEventData.image`，失败降级 `[image: mime, n bytes]`；前端 `ed1b0f6a7` 直连卡片按 workspace 内路径渲染 `FilePreview`。未做：按会话 TTL 清理、真实图片帧抓包。 [详情](#bug-103)                                                                                                       |
| BUG-104 | 缺陷 | 原生 View 菜单缩放绕过 AionUi 缩放状态（上游 #4410）                                            | 低     | fixed（单测验证，真机待验）                                    | 上游 #4410；`appMenu.ts:55-57` 用 Electron 原生 role `resetZoom/zoomIn/zoomOut`，绕过 `setZoomFactor` 与 `ui.zoomFactor` 持久化，控件/内存/持久化三处脱节。修复 `d5e012a12`：原生菜单改 click 调 `setZoomFactorPersisted`（Actual Size=1.0，快捷键 Ctrl+0 仍 0.95），不加 accelerator 避免双触发。 [详情](#bug-104)                                                                                                                                                                                                                                                                                                  |
| BUG-105 | 缺陷 | 用户粘贴截图发送后消息内显示异常（上游 #4389）                                                  | 低     | open（待真机验证）                                             | 上游 #4389；Lead 核对 issue 两张截图：用户把截图粘贴到发送框、发送后在消息中显示异常（不是工具图片、不是生成图片）。本地 `bc5a7a404` 已给 `FilePreview` 加 `[&_img]:object-contain`（修正 Arco 内层 `<img>` 默认 `object-fit:fill` 变形，BUG-090 同源），理论覆盖该路径；fork.27 未真机验证。候选修复=object-contain + 懒加载；真机项：粘贴宽/高截图发送后检查消息内图片是否完整、比例正确。 [详情](#bug-105)                                                                                                                                                                                                        |
| BUG-106 | 缺陷 | 上游 #4404：崩溃报告/日志上传开关                                                               | 低     | verified-clean（fork 构建 DSN 为空，功能实际关闭）             | 上游 #4404；fork 本地构建未注入 `SENTRY_DSN`：`electron.vite.config.ts:155,318` 以 `?? ''` 注入，`build-with-builder.js:498` 生成空 NSIS define；fork.27 产物 `app.asar` 内 `initSentry` 为 `dsn: ""`，`runStartupLogReport` 的 DSN 闸门被构建期折叠为无条件 skip（日志 `[sentry] startup log report skipped (SENTRY_DSN not set)`），SDK 文案 `No DSN provided, client will not send events.`；`o447951.ingest.sentry.io` 是 SDK 自带 disabled 测试 DSN，非上报目标。上游 CI `_build-reusable.yml:437,530,561` 会传 `secrets.SENTRY_DSN`，若 fork 改用上游 CI 或构建注入 DSN，需重新评估并补开关。 [详情](#bug-106) |
| BUG-107 | 缺陷 | 文档预览点击带普通锚点的相对链接（`./ISSUES.md#bug-001`）被拒并提示「无法确定所在目录」         | 中     | fixed（单测验证，真机待验）                                    | 用户实测 2026-12-13；根因（代码事实）：`markdownUtils.ts:67-77` 只把 `#L10`/`#L10-L20` 认作合法片段，`#bug-001` 被判 `hasInvalidHash`，`resolveLocalFileLinkReference` 返回 null，最终落到 `unresolved-relative` 与误导文案（真实原因是锚点不认，不是找不到目录）。修复 `0f8e85eba`：普通片段解析为 `anchor`，预览 metadata 新增 `targetAnchor`，MarkdownViewer 渲染后滚动到锚点；行号行为不变。复发：预览点 `./x.md#anchor` 仍弹提示、打开后未滚动到锚点、或 `#L10` 不再定位行。 [详情](#bug-107)                                                                                                                   |
| BUG-108 | 缺陷 | 会话内工具结果（Read 输出）里的 Markdown 表格显示为字面文本                                     | 低     | open（待产品决定）                                             | 用户实测截图；核对 DB（conversation 176417eb 等）：含 `\| BUG-001 \| … \| 见 ISSUES [#bug-001](./ISSUES.md#bug-001) \|` 的消息均为 `type=tool_call`（Read 结果），前端 `MessageToolCall.tsx:139-143` 把工具输出放进 `<pre>` 原样显示；Markdown 表格单元格本身已由 remark-gfm 解析内联链接（新增 DOM 测试验证）。需决定是否把工具输出改为 Markdown 渲染（任意工具输出将产生可点链接，需评估注入面与长输出性能）。 [详情](#bug-108)                                                                                                                                                                                    |

<a id="bug-001"></a>

### BUG-001 飞书卡片按钮提示「目标回调服务超时未响应」

**证据 / 根因**

长连接下 `card.action.trigger` 未处理、ACK 错（代码事实）。实测（`LARK_DATA_FRAME_DIAG`）：卡片事件**未分帧**（sum=1,seq=0）、ACK 已正确选 `{}`、卡片为 1.0 结构，飞书仍判超时

**下一步**

PR604 已合，会话可建、消息正常；下一步试 ACK `{"toast":{"type":"info","content":"…"}}` **2026-12-08 上游对照（一手 SDK 核实）**：飞书官方 Go SDK master `ws/client_message.go:79` 与 Python SDK master `lark_oapi/ws/client.py:357` 一致——只对 `type=event` 的 DATA 帧回 ACK，payload 为 `{"code":200,"headers":{"biz_rt":<实际耗时>},"data":<base64 JSON>}`；`type=card` 帧直接返回、不回复。上游 AionCore #816（全部改 code=0）与 #604（card.action.trigger 回 `{}`）均与此矛盾，**不可直接 cherry-pick**。本地现状：`frame.rs:85` 统一 `{"code":200}`、无 data/真实 biz_rt；`plugin.rs:416` 对所有 DATA 帧都回 ACK、不区分 type；event 分支无 card.action.trigger。下一步应按官方 SDK 语义重写 ACK 与分派后再实测，而不是移植 PR。 **2026-12-08 实测修复**：ACK 帧头改为全量复制原帧 headers + biz_rt 后，用户点卡片不再弹超时；日志 `Lark ACK frame headers` 确认原帧含 timestamp/sum/seq/x_frontier_arriverate/instance_id，此前仅保留 type/message_id/trace_id 导致匹配失败。出包 226be705（AionCore f45832cd）。卡片回调 data 回 `{}`（base64 e30=），普通事件 data=null。事件只执行一次。

<a id="req-005"></a>

### REQ-005 飞书长连接下支持卡片按钮（New Session 等）

**证据 / 根因**

见 BUG-001

**下一步**

随 BUG-001 一起收

<a id="bug-022"></a>

### BUG-022 资源管理器复用窗口后只闪任务栏，不弹到前台

**证据 / 根因**

用户实测（4f2e4194）：MT-013 确认不再重复开窗，但资源管理器只在后台获得焦点，任务栏图标闪烁，窗口没有前置。根因（推断）：`SHOpenFolderAndSelectItems` 只发出激活意图，aioncore 是后台进程，受 Windows Foreground Lock 限制，无权限把窗口拉到前台

**下一步**

置前方案：① 调用前 `AllowSetForegroundWindow(ASFW_ANY)`；② 调后枚举 `IShellWindows` 取目标窗口 HWND，`ShowWindow(SW_RESTORE)` + `SetForegroundWindow`；③ 若仍被前台锁拦截，`AttachThreadInput` 附加到目标窗口线程后再 `SetForegroundWindow`。三条需实测哪条在当前环境有效。**AionCore 16f8fe40** 已实现：`IShellWindows::FindWindowSW` 取 HWND（最多重试 3 次）→ `ShowWindow(SW_RESTORE)` + `SetForegroundWindow` → 失败 `AttachThreadInput` 重试；全部失败只 warn。产物 sha256 `72c99e09…`。**但 Rust 侧不保证成功**（Win10/11 前台锁），确定性方案在 Electron：AionUi 窗口是前台进程，调用 `shell.showItemInFolder` 不受前台锁限制；前端解析后已是绝对路径，可走本地 IPC，后端保留 WebUI 回退。**方案已批准**：新增本地 provider `shell.reveal-in-folder-local`，主进程校验 `isAbsolute`+`existsSync` 后调 Electron `shell.showItemInFolder`；统一封装，Electron 走本地、WebUI 回退 HTTP。改动点：InlinePathCode、PreviewPanel(filePath 分支)、useUpdateNotificationController 两处。**残余**：PreviewPanel 的 `projectRef` 分支走后端 `fs.reveal`，需后端把绝对路径交给前端，单列后续。**已实现 `7a82962`**：新增本地 provider `shell.reveal-in-folder-local`（主进程 `isAbsolute`+`existsSync` 校验后调 Electron `shell.showItemInFolder`），renderer 统一封装 `revealPathInFolder`（Electron 本地 / WebUI HTTP，本地 false 不回退、异常才回退），切换 InlinePathCode、PreviewPanel(filePath)、更新通知两处；32+5 passed。**待出包实测**前台弹出与选中。**2026-12-09 用户实测（fork.2）**：仍只闪任务栏、不前置；git 核实 `7a82962` 不在 fork.2 构建基线（6f109da4）内，属旧包复现而非回归，待 fork.3 出包后按 MT 验证窗口前置与目标文件选中

<a id="bug-021"></a>

### BUG-021 会话运行中斜杠命令补全延迟数十秒

**证据 / 根因**

用户实测（760a87be）：执行 `/compact` 前两次输入 `/com` 均无补全，等待十几秒到半分钟后 `/compact` 才出现。**已排除** Agent 初始化延迟——当时会话已运行很久、上下文 70–80%，`available_commands_update` 不可能还没到

**下一步**

**侦察结论（代码事实）**：命令来自 Agent 目录（ACP `available_commands_update` / claude `control_response{initialize}.commands`），本地 DB 已有 109 条含 compact；非懒加载、无周期刷新、非渲染阻塞。真实根因：**长会话 ≠ 进程存活**——空闲回收会重新 spawn，命令目录从空开始直到 initialize 推送（今日日志 Idle kill 29 次、runtime recovered 74 次）。空窗期菜单不渲染且 `SendBox:2040` 把 `loading` 硬编码 false。另两处缺陷：task 未建时 GET 404 被静默吞掉；`CatalogPreload` 不含 commands。修复：C 实时为空回退 DB 持久目录 + 预载 commands（Rust，治本）；B 空推送不覆盖 + 空 GET 重试（Rust，防御）；A 菜单加载态（前端）。**后端已实现 `dedafbd9`**：C1 `get_slash_commands` 实时空时返回 `catalog_preload.available_commands`；C2 `CatalogPreload` 解析持久 handshake 的 commands；C3 无活跃 task 返回 404 + `AGENT_NOT_READY` + `retryable:true`；B4 `translate.rs` 空更新不产事件，`acp_conn.rs`/`claude_conn.rs` 补 `!is_empty` 守卫。B5（空 GET 后强制重发）未做，理由：C1 已消除空窗且无重试入口。新增 4 条测试通过；产物 `71b1ae31…`。既有失败（terminal、cli_process flaky、conversation 2 条）与本次无关。**前端 A 已实现 `274e1b5`**：`useAcpMessage` 新增 `slashCommandsLoading`，首次拉取/`AGENT_NOT_READY` 保持加载并 2s 重试，推送或成功后切换；`SendBox` 传 `slash_commands_loading`，controller 加载时仍开菜单，菜单显示「命令加载中…」（13 语言）；36+51 passed。残余：Aionrs 的 `useSlashCommands` 未纳入。**补充修复 `314b6f7`+`433ee05`**：①空 200 不是最终结果——aioncore 在 runtime 就绪后会先返回 `200 + []` 约 2–4 秒才返回 109 条命令，现空 200 保持 loading 并 2s 重试（上限 10 次）；②会话复用同一组件实例时旧命令数组残留，现 conversation_id 变化先清空再进入加载。隔离 WebUI 实测：冷会话 0.3s 显示加载中+9 项，6s 后 117 项含 compact；切换路径恢复正确

<a id="bug-023"></a>

### BUG-023 飞书渠道重复投递：用户未发消息却收到重复内容

**证据 / 根因**

用户实测（4f2e4194）：飞书时不时收到重复消息。前序会话「新会话创建测试」（id 01f785f2，source=lark，绑定群 oc_0e1cfcad65b65eb293ccab762ee1da12）排查：日志 `logs/2026/12/07/2026-12-07.aioncore.log` 显示 22:55:42.047 与 22:55:42.071 连续两条 `aionui_channel::stream_relay`，内容长度均为 312 字；日志出现多行 `swallowing deferred duplicate terminal`；更早 17:02→18:02、18:02→19:08 的内容约每小时重放一次。推断（未验证）：stream_relay 去重不彻底，deferred duplicate terminal 未被完全吞掉；同一群下另有 821842ec、b294f28f 两个会话可能叠加

**下一步**

先查 `aionui_channel::stream_relay` 的去重键（turn_id/msg_id/terminal 标记）与 `deferred duplicate terminal` 的消费路径，定位为什么同 turn 的两条 relay 都发出；再查约 1 小时周期的重放来源（定时重试/恢复逻辑）。**根因已确认（代码事实）**：mid-turn 消息使同一 turn 被两个 relay 订阅——`message_service` 无论 `delivered_midturn` 都返回 `stream_rx`，orchestrator 再起一个 relay；两个 relay 都收到同一个 Finish。另：每小时重放源于 `LARK_EVENT_DEDUP_TTL` 仅 5 分钟，平台长延迟重试会重新分发。`AionCore 1c39745b` 修复：新增 `relay_subscription()`，mid-turn 不返回订阅；orchestrator 区分 mid-turn 与 task-missing 日志；TTL 改为 24 小时。新增 2 条单测，`aionui-channel` 242 passed。产物 `610457a5…`。**P5-29 重新定位并修复（`c8e1817a`+`9fe3d95e`+`0de2d058`）**：证据链显示同一条旧消息（text_len 90/6/99）跨数小时反复 dispatch，进程重启后仍重投——去重仅为内存 HashMap+TTL，重启即丢。① 迁移 045 `channel_processed_messages(platform,message_id)`，转发前 `INSERT OR IGNORE` 原子去重，7 天清理，DB 失败 fail-open；② 回滚 1c39745b 的 mid-turn 简化修复（会丢消息），改为 per-chat `RelayRegistry`，relay 存活则复用、结束则释放；③ dispatch 日志带 message_id。db 371 passed。产物 `47565db1…`。**不可逆**：库升至 45，部署后不能回退到上限 44 的旧版。**后续实测发现 ID 去重被绕过**：飞书重发旧消息时会生成新 message_id（01:08 收到「我没跟你说话…」内容与旧消息相同但 ID 全新，同 sender）。**P5-34**：补内容级去重 `(platform, sender_id, content_hash)` + 5 分钟窗口，仅纯文本，ID 先判内容后判，日志可区分。**用户决定：先观察，暂缓实现（P5-34 已中断）**，后续再处理。观察期只要有重复消息就记录时间点，日志已带 message_id 可回溯。**最终处置（用户选 B）**：内容去重实现已提交于 `167d2acc`，随后 `git revert` 为 `7fe1ea14`；迁移 046 已移除，AionCore HEAD 停在 revert 提交，数据库保持 45。aioncore bundle 重新编译为 `fed087866f782323dd8f1d7e2e668fbeadde9131e636dd431c79149d6efb6f7d`，产物验证 046=0、045=5。代码保留在历史提交中，后续可恢复。stash 已 drop **2026-12-08 关联修复**：飞书 ACK 匹配失败已修（见 BUG-001，226be705），官方 #796 指出 ACK 超时会导致平台重试并把重投消息当新任务执行 3-4 次，该重试来源应已消除；本次卡片点击只执行一次。内容级去重仍保持暂缓，继续观察；若再出现重复，按日志 message_id 区分「同 ID 重试」（应已消失）与「新 ID 重发」（仍需内容去重）。

<a id="bug-024"></a>

### BUG-024 团队并行视图设成 2/3/4/5 列后，超出部分没有横向滚动条

**证据 / 根因**

用户实测（90032914）：列数设置生效、列宽正确，但成员数多于所选列数时看不到后面的列，无法横向滚动。推断（未验证）：外层滚动容器 `overflow-x` 未生效或被 `overflow:hidden` 覆盖，或 flex 子项 `min-width:0` 导致收缩而非溢出

**下一步**

查 `TeamPage.tsx` 并行视图滚动容器的 overflow 设置与父级样式；确认 `flex: 0 0 N%` 子项不会收缩；补「成员数 > 列数时容器可横向滚动」的测试或说明只能出包目验

<a id="bug-025"></a>

### BUG-025 并行视图左切箭头动画方向错误

**证据 / 根因**

用户实测（6451fa4d）：横向滚动可用、右切正常；左切时动画仍向右。相关：`TeamPage.tsx` 的 `scrollToPrev`/`scrollIntoNext` 走 `handleTabClick`，滚动依赖 `scrollIntoView({inline:'start'})`

**下一步**

查目标已在视口内时 scrollIntoView 的行为、active 切换是否触发其他滚动、CSS direction/transform；左切应向左平滑移动。**P5-44 `a874144`**：抽出 scrollColumnIntoView 供点击/挂载/active effect 共用，移除 scrollIntoView；Playwright 实测 1467→489 左降。**新现象（c023f174）**：左右切都变成"闪一下/刷新"。**P5-46 `b61fe22`**：移除 handleTabClick/挂载 effect 的 opacity 闪烁；并定位到第二来源——激活列 SendBox `textarea.focus()` 原生把离屏输入框瞬间滚入，抢占 scrollBy smooth（实测无 scrollBy 调用、单帧跳变），改为 `focus({preventScroll:true})`。Playwright 复测右 978→1467 / 左 1467→978 各 49 个中间帧、opacity 恒 1、8/8 列未重挂载。**用户验收新问题**：每次方向切换后第一次点箭头无反应，第二次才滚——根因是箭头语义为「切换 active 列」而非「滚动一屏」，目标列已在视口内时 delta=0；改为滚动一屏语义。**修复 `75c049b`**：箭头改为 `scrollByPage`（±clientWidth\*0.9，最小 240px），不再切换 active 列；标签点击仍走 handleTabClick 定位。实测首次右箭头 0→978（61 个中间值）、首次左箭头 978→0（69 个中间值）。**`75c049b`**：箭头按 clientWidth 90%（最小 240px）翻页且不再切 active；25813 实测首次右箭头 0→978（61 帧）、首次左箭头 978→0（69 帧），opacity 恒 1

<a id="bug-026"></a>

### BUG-026 会话菜单「永久删除」被截断，需滚动才能看到

**证据 / 根因**

用户实测（75abb1d9，截图）：会话行右键菜单展开后「永久删除」在底部被截断，出现滚动条。根因：`ConversationRow.tsx:353` `Dropdown position='br'` 固定向右下展开，会话行靠近窗口底部时菜单超出视口

**下一步**

改为自适应翻转（autoFitPosition 或按需切换 position），保证所有菜单项可见可点，不改变顺序。**P5-44 `a874144`**：除方向外，实测根因还有 Arco `.arco-dropdown-menu` 默认 `max-height:200px;overflow:auto`；已改为 `calc(100vh-48px)` + autoFitPosition。Playwright 500px 视口底部行菜单 226px 全可见、无内部滚动

<a id="bug-027"></a>

### BUG-027 建议占位上右键无反应，菜单不出现

**证据 / 根因**

用户实测（打包 App，占位可见）：右键灰色建议没有任何反应。**实测复现（App asar + 隔离 userData + CDP）**：右键文字本身命中 `sendbox-reply-suggest`，菜单正常；右键文字下方 6px 命中 textarea，Electron 对 textarea 不弹原生菜单，故看起来无反应。根因：占位层只覆盖 `top:4px/height:20px` 首行

**下一步**

`1f2089f`：占位改为覆盖整个 highlight container（inset:0 + padding-top:4px），空输入时输入区任意位置右键都出「转为输入」；按钮在容器外不受影响（elementFromPoint 命中 BUTTON）。CDP 注入同款 CSS 复测通过；WebUI 1400x800/1200x520 通过。补点击占位聚焦单测。**最终交互 `f884522`**：按队长决定移除右键菜单，改为空输入时 textarea 按 ArrowRight 采纳建议（光标末尾、不发送）；有内容不拦截。占位命中区回退首行 20px，右键不再有任何菜单，点击占位仅聚焦输入框。Playwright 实测：ArrowRight 后 value=建议、caret=5、占位消失；右键菜单数 0；有输入时 ArrowRight 不改写。

<a id="bug-020"></a>

### BUG-020 `cargo test -p aionui-shell` 在 Windows 上必有一条失败

**证据 / 根因**

实测：`linux_show_item_percent_encodes_spaces_in_uri` 失败，实际输出未编码的 `file:///home/user/My Downloads/...`。根因（代码事实）：测试写死 Linux 路径 `/home/user/...`，Windows 上 `Url::from_file_path` 判为相对路径而走 fallback，不做百分号编码。该测试 2026-08-19 上游引入（`1e20ab46`），`13b4d2a7` 中完全相同，与 BUG-018 改动无关

**下一步**

在测试里按 `cfg(unix)` 门控，或改用平台无关的临时绝对路径；不阻塞 Windows 交付

<a id="bug-018"></a>

### BUG-018 右键「在资源管理器中打开」重复触发会打开多个资源管理器窗口

**证据 / 根因**

根因（代码事实）：AionCore `shell.rs:35-37` Windows 分支执行 `explorer /select,<path>`，每次都是新进程，不复用已有窗口。用户期望：已有资源管理器窗口时复用并前置（Windows `SHOpenFolderAndSelectItems` 的行为）

**下一步**

`AionCore c00eb8ed`：Windows 分支改走 `SHParseDisplayName` + `SHOpenFolderAndSelectItems`（windows-sys 0.61，4 个 feature）；COM 初始化配对、`\\?\` 前缀剥离、失败回退 `explorer /select` 并记 warn。cargo clippy/fmt 通过，Windows 相关 7 条单测通过。**待出包实测**：同目录重复触发是否复用窗口；若用户开了「在单独的进程中打开文件夹窗口」仍多开，再补 `IShellWindows` 枚举+置前

<a id="req-018"></a>

### REQ-018 产品改名为 AIDock（暂缓执行，先调研）

**证据 / 根因**

已定名 **AIDock**（副标题 "All your AI agents, one dock"）。名称查重已完成：GitHub/npm/PyPI/crates 包名全空；AIDOCK 中国商标 61576244 已驳回销亡、当前无有效注册；同名风险为以色列异业公司 + 两个小 Chrome 扩展。**改名不能只改字符串**：当前用户数据在 `%APPDATA%\AionUi\aionui\`（1.2GB，主库 `aionui-backend.db`），Electron userData 跟随应用名，改名后新版会读 `%APPDATA%\AIDock`，不做迁移等于数据全丢。调研中（P5-27）：全量改名点、数据迁移方案、必须改/可以改/不要改三档清单、提交分批 **P5-27 结论**：userData 由 productName 决定，改名后会换目录。推荐首版**零搬迁**——在 `configureChromium.ts` 最先（任何 `app.getPath('userData')` 之前）对打包态 `app.setPath('userData', <旧 AionUi 目录>)`，数据原地可用；后续版本再做一次性 `renameSync`/`cpSync` 迁移。三档：**必须改** package.json name/productName、electron-builder productName/executableName/copyright、index.html、tray、About、manifest、i18n（928 处/71 key/13 语言）；**不要改** appId `com.aionui.app`、协议 `aionui://`、42 个 `AIONUI_*` 环境变量、DB/配置文件名、localStorage 前缀、aioncore 二进制名。分三批提交：①身份+数据安全（不含 executableName/appId）；②可执行文件与分发；③外部与美化。**未验证**：改 productName 后 NSIS 安装目录/升级行为、卸载注册表键是否完全由 appId 派生，需实测

**下一步**

—

<a id="req-019"></a>

### REQ-019 会话支持删除（不只是归档）

**证据 / 根因**

现状：无用会话只能归档，归档列表会越积越多。用户要求提供删除能力

**下一步**

**已澄清**：① 物理彻底删除，不做软删除/回收站；② 删除前必须二次确认；③ 不支持批量；④ 连带清理 messages/artifacts/runtime 记录与该会话工作区临时目录；⑤ 渠道绑定需解除但不删渠道本身。**后端已存在**：`DELETE /api/conversations/{id}`（routes.rs:120/209-215 → service.rs:2577-2690），含归属校验、工作区自动清理与共享保护、`mark_deleting`、kill agent、级联删除（messages/artifacts/snapshots 均 CASCADE）、`assistant_sessions` SET NULL 解绑、广播。`944504b3` 补审计计数与测试（db 372 passed）。cron 绑定会话删除后会新建替代会话（不复活原 id），是否停 cron 另议。**前端 P5-42 已实现**：`e9221d0` 会话行菜单「永久删除」+ 二次确认（danger），调用既有 `ipcBridge.conversation.remove`；成功刷新列表，删除当前会话则跳上一会话/`/guid`；失败展示后端原因。13 语言文案已补。待出包目验

<a id="req-020"></a>

### REQ-020 长会话中模型输出退化为单字（DeepSeek，压缩后仍复现）

**证据 / 根因**

用户实测：与 DeepSeek 长时间对话后，回复与思考过程退化为「好」「改」等单字；执行压缩后仍不恢复。在其他软件中的惯例是重开新会话，但团队模式不希望频繁新开

**下一步**

先查根因：①压缩是否真正减少了发送给模型的上下文；②长会话消息历史是否异常膨胀/重复；③是否为 DeepSeek reasoning 通道在长上下文下的退化；④是否存在输出截断配置。**P5-48 根因（代码事实+公开证据）**：①模型侧退化有公开记录（DeepSeek-V3 #1420 等）；②客户端放大器——aionrs 压缩把整段历史交给同一模型做摘要且**只校验非空**（auto.rs:152-155），坏摘要成为唯一上下文→永久固化，解释「压缩后不恢复」；claude 直连路径由 CLI 压缩，AionCore 每回合只传当前 prompt。③放大器：模型名带 `[1m]` 时 CLI 按 1M 窗口算，压缩触发更晚、退化区间更长。**方案顺序**：先试去掉 `[1m]`（零代码）→ c 退化检测+摘要校验 → a 摘要+最近 N 轮原文 → b 会话轮换+交接摘要（复用 team_clear_agent_context）。报告：doc-center 2026-12-08-aionui-req020-long-context-degeneration.md。**set_model 分析（P5-50 侦察）**：`set_model` 不重建进程/不重启 HTTP/不清空对话，只改内存状态；但本地模式会往对话插入 3 条 meta 消息（模拟 /model），切走+切回共约 6 条。实测切模型后 model 字段与消息序列同时变化 → 上游 prompt cache 键失配 → 强制重算，这是**绕过旧状态而非修复退化**。代价：meta 消息永久占用 token、两次全量冷缓存重算、可能触发额度探测。**方案**：检测到退化时给用户一个手动「恢复」按钮（切走再切回），不自动触发。**五条路径全部实测（2026-12-08）**：①切到另一个**实际**模型 ✅有效（qwen↔deepseek）；②切到假名/别名 ❌（网关归一化，cacheRead 仍 13568）；③重启运行时+resume ❌（prefixHash 完全不变）；④改 system prompt ❌（resume 忽略新 append；set_model 的 system_prompt 是替换会挂进程）；⑤末尾追加内部消息 ❌（前缀缓存照常命中）；⑥压缩 ❌（用户实测无效）。**根因**：上游缓存键 = 实际模型 + 前缀，单模型下客户端无法在不丢上下文的前提下改变二者。**唯一剩余路径**：Fresh 新会话 + 重放完整历史（改动大），**用户决定搁置**，待降质后再评估。**P5-51 改为 `/refresh` 斜杠命令**：用户要求命令而非按钮；但「切模型」在单模型场景不可用，最终动作改为侦察中的「重启 CLI runtime + resume 恢复历史」。前端骨架 `9224fc9` 已落：`/refresh` 注册（13 语言描述）、菜单/发送两条路径拦截、清空输入不发送不入历史、防抖 ref + TODO 钩子（当前提示「功能开发中」）；刷新动作待后端结论接入，本提交不含切模型。**2026-12-08 正式搁置**：切假名、重启 resume、改 system prompt、追加消息、压缩五条路径均实测失败，单模型下没有「保上下文 + 强制重算」的办法；唯一剩余「Fresh 新会话 + 重放历史」改动大，用户决定暂缓。`/refresh` 框架保留（9224fc9），执行动作留空，后续启用

<a id="bug-013"></a>

### BUG-013 飞书渠道重启后不自动连接

**证据 / 根因**

- P5-39 早期结论：当前代码 + Local + 含 `38fe5e6` 的构建下，重启能自动恢复（7 次真实 boot 均 restore→Lark started）；「每次都失败」是旧构建（缺 `38fe5e6`）。Local 绕过 AionPro 的 None 分支（`state.rs:745-747`）。
- 剩余两缺口：①恢复只重试 3 次（约 7s），耗尽后无周期 reconcile、无网络恢复补触发；②Lark `ws_loop` 连续 10 次失败永久退出但不回写状态，manager 的 connected 只看内存实例 → 界面显示已连接实际收不到。

**修复与验收（2026-12-11，P5-213）**

- 修复：AionCore `940a6343`（2026-12-08，已推送 `origin/maintain/v2.2.x`）：
  - 60s 周期 reconcile（幂等、不覆盖用户手动关闭）：`crates/aionui-channel/src/manager.rs:483-491`；
  - WS 终态回写：`crates/aionui-channel/src/plugins/lark/plugin.rs` 的 `terminal_error` → `status()=Error` → manager 报 `connected=false`；
  - 启动重试保持 3 次（1s/2s/4s 退避）。
- 实测（P5-213 复核实跑）：`reconcile` 4 passed、`errored_plugin_reports_not_connected` 1 passed、`restore_retries_transient_start_failure_until_success` 1 passed；Lark 用例需 `--features lark`，`terminal_ws_error_is_reported_as_error_status` 1 passed。
- 状态：fixed（无需再真机验证：reconcile 与状态回写均为单测直测的既有失败路径）。

<a id="req-009"></a>

### REQ-009 AI 推荐建议以灰色占位显示在输入框，右键实体化后可直接回车发送

**证据 / 根因**

现状：用户需手动复制或打字「同意/同意A」，操作成本高

**下一步**

触发条件：AI 给出**明确的倾向性推荐**即显示——候选可以有多条（A/B/C），只要明确推荐其中一条就显示该条内容；**仅当无倾向、需用户自主判断时不显示**。右键实体化为可编辑文本，回车发送。**方案已定（结构化标记）**：约定隐藏块 `[REPLY_SUGGEST]短文本[/REPLY_SUGGEST]`；`[SKILL_SUGGEST]` 在本仓库已有成熟先例（`skillSuggestParser.ts` + `MessageText` 剥离）。阶段 1 前端解析/剥离/灰色占位/右键实体化（无标记时零行为变化）；阶段 2 AionCore 在 preset 组装处（`service.rs:1228-1245`）追加注入指令，逐 backend 验证。启发式解析判定为不可靠，不采用。**Claude Desktop 实现调研（ion-dist.asar）**：聊天中的建议回复由服务端推送 `server_notice` 消息，body 为 `{kind:"suggested_replies",root:<消息id>,answers:[...]}`，前端只认该结构；点击走 `prefillOnly:true` 仅预填输入框。清洗规则（`CUe`）：trim 非空、排除 `/` 与 `:` 开头、≤40 字符、NFC 去重、最多 5 条。我们无服务端生成层，故用模型标记产生同等结构，过滤规则照搬上述五条。**阶段 1 已提交 `7b11b0e`（23 files）**：`replySuggestParser` 解析/剥离（无标记原样返回）、`MessageText`/`getLastAssistantText`/`turnCopy` 统一剥离、SendBox 灰色只读占位 + 右键「转为输入」不自动发送、13 语言 i18n、58 passed。已知风险：占位层 `inset:0 + pointer-events:auto` 可能拦截拖拽上传或遮挡按钮，已让前端修正。**阶段 2 方案已定（P5-18 调研）**：Claude Code CLI 自带 `--prompt-suggestions`，回合结束后本地用当前会话模型生成 `prompt_suggestion` 消息（复用暖缓存、单轮、无工具；窗口失焦或缓存冷则跳过），不依赖 Anthropic 账号。AionCore 在 claude 启动参数加上该开关、流解析增加 `prompt_suggestion` 分支，前端直接复用已完成占位。`[REPLY_SUGGEST]` 标记仅作 aionrs/codex 的后续兜底。**P5-49 重做（推翻 P5-40）**：P5-40 的「6/13」是测试方法失真（只跑 1–3 轮、暂停实验干扰时序）。重测 11 轮：第 2 轮后 10 次请求 9 次出帧，**第 3 轮起 9/9 = 100%**；代理日志证明 10/10 请求都有有效模型返回，唯一丢失是第 2 轮 warm-up 时序。桌面端链路（asar 实证）：设置默认 true → 主进程 initialize 传 promptSuggestions → CLI 每轮结束用当前模型生成（maxTurns=1、禁工具、复用暖缓存）→ 主进程透传 `type==="prompt_suggestion"` → renderer 渲染灰色 ghost。生成门槛：assistant 消息≥2、暖缓存、未缓存 token≤1e4。**决定实现（方案 A 复用 CLI）**：AionCore 6 处（版本探测、extra_args、帧解析、新事件、映射、转发）+ 前端 2 处（消息类型、SendBox 取事件，复用已有占位 UI）。P5-40 抓帧验证结论（claude 2.1.337 实测）**：支持，输出独立 NDJSON 帧 `{"type":"prompt_suggestion",...}`；但门槛高——单轮不出，需 assistant 消息≥2 且有暖缓存，第二轮起才生成；result 后 0.6–1.6s 出帧；无窗口/失焦照常生成；**deepseek 中转下 13 次请求仅 6 帧**，被丢弃的请求照样计费；单次成本约 cacheRead 14.8k + input 340–440 + output 30–140 tokens。接入需后端加参数（claude.rs:1068，须版本门控）+ 解析（claude.rs:297）+ 新 SessionEvent，且前端 parser 只认 `[REPLY_SUGGEST]` 标记、**必须同步改**。**推翻「暂不实现」**：用户要求接。AionCore `648293ec` 完成 6 处（--help 探测 --prompt-suggestions、extra_args、prompt_suggestion 帧解析、SessionEvent::ReplySuggestion、AgentStreamEvent 映射、background watcher out-of-turn 转发，ephemeral 不落库、不重开回合）。前端 `69aaab0`：chatLib 新增 reply_suggestion 消息类型与 transformMessage；MessageList 过滤不渲染；ACP handler 仅 merge 不置 running；SendBox 优先事件建议、无事件回退 [REPLY_SUGGEST]，loading/跨会话/旧回合已出现用户消息时隐藏，无建议不报错。测试 383 passed。**未联调真实 CLI\*\*：需新 aioncore 二进制 + 第 2+ 轮暖缓存会话出包目验

<a id="req-010"></a>

### REQ-010 消除「已安装 claude 高于验证版本」的每次新会话提示

**证据 / 根因**

现状：本地 2.1.337，代码 `VERIFIED_CLAUDE_VERSION = "2.1.287"`（`cli_version.rs:39`），每次新会话提示。代码注释规定：提升该常量必须让 `live_ws_http_parity_e2e` 对真实 CLI 通过，不能只看版本号

**下一步**

方案：改常量→跑 `cargo test -p aionui-app --test live_ws_http_parity_e2e -- --ignored`→通过则提交并编译部署；不通过则回退并记录失败点。**2026-12-08 尝试结果**：实际 CLI 2.1.337；常量改 2.1.337 后跑 `live_ws_http_parity_e2e`，两次均无法得出结论——全量 14 用例后台跑满 30 分钟被系统终止且 stdout 管道缓冲为空；单跑门禁用例 11 分钟仍阻塞在 initialize/HTTP send 阶段（CPU 仅 3s）。按规则已回退常量到 2.1.287，未提交。**暂缓**：属测试可观测性/环境问题，非代码问题；建议先给 agent initialize 加超时再重试，不盲跑消耗额度

<a id="req-011"></a>

### REQ-011 新增设置：消息立即发送（插话）还是排队

**证据 / 根因**

当前行为：AI 生成中可输入并发送，消息自动**排队**，等本轮结束再插入会话，不打断。现状只有排队，无选择

**下一步**

增加设置项：「立即发送（插话/打断）」或「排队」。默认保持排队，避免误打断。**侦察（代码事实）**：`supports_midturn_delivery` 静态判定 `matches!(backend,"claude"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 \| "codex")`（`capability.rs:270-272`）；true = claude/codex，false = aionrs/antigravity/通用 ACP/未知。现状 claude/codex busy 时**已直接投递**，本需求默认排队会把它们改为先入队；选立即发送才恢复直接投递，不支持的 backend 提示并回退 enqueue。语义是「插入当前回合」，不是打断（真正打断只有团队模式 interrupt）。`fc538ab`：Settings → 系统新增「生成中发送消息」（键 `chat.sendMode`，默认 queue）；AcpSendBox/AionrsSendBox busy 分支按设置处理，立即+支持才直投，否则提示 `immediateUnsupported` 并 enqueue；13 语言；47 passed。**未出包，待人工验收**

<a id="bug-014"></a>

### BUG-014 AI 生成中发送「图片+文字」被拒，提示放到草稿箱

**证据 / 根因**

根因（代码事实）：ACP busy 分支 `!supportsMidturnDelivery && isBusy` 直接 toast+拒绝，不读附件（`AcpSendBox.tsx:445-455`）；用户看到提示说明当时 `supportsMidturnDelivery=false`（状态未 hydrate/滞后，推断）

**下一步**

`c3e8807`：busy 且不支持 midturn 时改为 `enqueue({input, files, sessions})`，附件随队列入库；补测试。`2713902` 收尾残留：上传中按 Enter 改为 i18n 提示（不再静默 return）、`AionrsSendBox` busy 改为 `enqueue` 并与 AcpSendBox 对齐；13 语言同步。**未出包，待人工验收**

<a id="bug-015"></a>

### BUG-015 右键「在资源管理器中打开」只打开目录，未选中目标文件

**证据 / 根因**

根因（代码事实）：AionCore `shell.rs` Windows 分支只传父目录给 explorer

**下一步**

`AionCore 13b4d2a7` 改用 `explorer /select,<绝对文件路径>`；用户实测（构建 2b85e6d7）：**资源管理器中已选中文件**

<a id="bug-016"></a>

### BUG-016 不支持预览的格式，右键菜单文案与其他路径不一致

**证据 / 根因**

用户实测（9dd5fd2d）：`.doc` 等 unsupported 文件右键显示「打开文件所在目录」

**下一步**

`AionUi ece36f1`：zh-CN 统一为「在资源管理器中打开」；用户实测（2b85e6d7）右键行为正常

<a id="req-014"></a>

### REQ-014 团队并行视图的列宽/列数控制

**证据 / 根因**

现状：各角色列宽固定，长内容被压缩，无法按需调整

**下一步**

`64380bf`（方案 B）：设置 → 系统新增「一屏显示的角色数」2/3/4/5（默认 3，键 `team.parallelColumns`）；桌面并行视图按 `100/min(列数,成员数)%` 均分，成员多于列数时横向滚动；移动端/单聊/看板不变。13 语言同步，6 条新单测 + 团队 182 passed。**未出包，待人工验收**

<a id="req-017"></a>

### REQ-017 不支持预览的路径也应有可交互视觉提示

**证据 / 根因**

用户建议：`.xls` 等 unsupported 路径左键无动作，但右键有菜单；当前没有下划线/手形光标，用户不知道可以右键

**下一步**

`5a0f627`：样式条件改为 `canOpen \|\| canReveal`，unsupported 路径显示下划线与手形光标；`role`/`onClick` 仍只在 `canOpen` 时设置，左键行为不变。用户实测（760a87be）：下划线与手形正常，左键无动作、右键可用

<a id="bug-019"></a>

### BUG-019 粘贴图片后不发文字就无法发送

**证据 / 根因**

用户实测（760a87be）：复制图片粘贴到输入框，发送按钮不可用/回车无反应；补一个字符「1」后才能发出。根因（代码事实）：`SendBox/index.tsx:1673` `hasDraftToSend = input.trim().length > 0 \|\| domSnippets.length > 0`，不含已上传附件；纯图片时 `hasDraftToSend=false`（`isSendActionDisabled` 与回车路径都受它门控）

**下一步**

`44ad4b8`：复用已有 `hasPendingAttachments`，新增 `canSubmitMessage = hasDraftToSend \|\| hasPendingAttachments`，发送按钮与空内容早退改用它；草稿按钮仍保持文本-only（队列要求非空文本）。单测新增 3 条，16+39 passed。用户实测（4f2e4194）：纯图片无文字发送成功，后端接受「空 input + files」。忙碌时纯图片入队仍受队列 emptyInput 规则限制（未处理）

<a id="req-015"></a>

### REQ-015 URL 链接支持右键「在默认浏览器中打开」

**证据 / 根因**

现状：点击 URL 可能在右侧预览或内置浏览器打开；无法直接交给系统默认浏览器

**下一步**

`a5ac39e`：新增 URL 识别与 `InlineUrlCode`，Markdown 链接同行右键「系统浏览器打开」；裸文件名定位、按预览能力放行一并完成。测试 112 + 64 passed。**运行时待人工验收（MT-007/008）**

<a id="req-016"></a>

### REQ-016 团队消息投递缺少「已受理」确认，Lead 被迫轮询

**证据 / 根因**

现状：`team_send_message` 只返回投递瞬间状态（queued/running、`active_turn_id`），不保证对方真的开始处理；任务板不会因投递自动流转；Lead 只能反复 `team_members`/查工作区，或在 prompt 里写「收到请回复」——那是用模型自觉补机制的洞，不可靠

**下一步**

机制层修复：① 任务投递时任务板自动 `pending → in_progress` 并记录 `started_at`；② 固定时限内对方回合未启动，向 Lead 推明确信号（未开始/被阻塞）；③ 对方回合结束自动回传结果并流转任务状态；④ Lead 不再需要轮询或在 prompt 中索要回执。**调研结论（代码事实）**：信号已存在（`event_loop.rs:193-195` 置 Working → `mark_started` `coordinator.rs:684-730` → 广播 `team.slotWorkChanged(running)`），前端已订阅消费（`ipcBridge.ts:2440-2449`、`useTeamRunView.ts:286-295`）；缺的是 Agent 面向通道——Lead 是 LLM，收不到 WS 事件，`send_message` 只返回投递瞬间快照；任务板 `create` 固定 pending 且消息不带 task_id，故无法自动 in_progress。**采纳 A+B**：A `send_message` 增加可选 `await_started_ms`（≤5s）返回 `started/active_turn_id/started_at_ms`；B 消息可带 `task_id`，`mark_started` 时自动置 in_progress 并复用 `team.taskChanged`。C（Lead 邮箱写受理通知）暂不加，避免空转。**已实现 `AionCore de747f02`**：`team_send_message` 新增 `await_started_ms`（0–5000，50ms 轮询至 Running，超时返回 `started=false` 不失败；广播不等待）与 `task_id`（经 lease/intent 进入批次，`start_task_if_pending` 幂等置 in_progress 并写 `started_at_ms`，复用 `team.taskChanged`；未知/跨团队忽略并 warn）。未传参时 JSON 与旧版一致。新增 7 条测试，`aionui-team` 496 passed。产物 `2123b235…`

<a id="req-012"></a>

### REQ-012 消息中的文件/目录路径可交互：左键预览、右键在资源管理器打开

**证据 / 根因**

注入点：MarkdownView 的 code 分支（`Markdown/index.tsx:91-97`、`CodeBlock.tsx:100-107`）。仅行内单行 code 识别

**下一步**

`05d42ac`：`inlinePathDetection` 保守识别（绝对路径带扩展名/斜杠，相对路径限 docs/packages/scripts/resources/tests/src）；左键复用 `onLocalFileLink`，右键 `shell.showItemInFolder`；拒绝 URL/glob/traversal。测试 37 + 回归 78 passed。**正文裸露路径未覆盖（后续单列）**

<a id="req-013"></a>

### REQ-013 编辑 MD 文档后，已打开的预览面板自动刷新

**证据 / 根因**

根因：预览打开时一次性读取无重读；既有 fileStream 只覆盖后端写入，目录监听只标记 stale（`PreviewContext.tsx:584-614`、`useLocalFilePreview.ts:29-95`）

**下一步**

`6c5d38d`：project 文件复用目录信号 350ms 防抖重载；local/upload 新增主进程单文件监听（`fileWatchService`，refcount + 绝对路径校验，切换/关闭取消）。单测 280 passed。**Electron 运行时未实测，待出包人工验收**

<a id="bug-028"></a>

### BUG-028 `terminal::tests::default_cwd_applies_when_agent_sends_none` 在 Windows 必失败

**证据 / 根因**

实测（AionCore a7fb2120）：`cargo test -p aionui-ai-agent --lib terminal::tests::default_cwd_applies_when_agent_sends_none` 失败，原文 `left: "/tmp/.tmp6Ot3aM"` / `right: "\\?\C:\Users\pyzn\AppData\Local\Temp\.tmp6Ot3aM"`。代码事实：`terminal.rs:121-133` 无 args 时 Windows 走 `cmd /C pwd`；本机 PATH 命中 Git 的 `C:\Program Files\Git\usr\bin\pwd.exe`（`cmd /C where pwd` 实测），MSYS 版 pwd 把 `C:\...\Temp\.tmpX` 打印成 `/tmp/.tmpX`，而 `std::fs::canonicalize` 返回带 `\\?\` 前缀的路径，两者不可比，`wait_for_output_contains` 等满 5s 后断言仍用期望串。定性：既有问题——terminal.rs 不在 REQ-021/P5-60 diff 内，与压缩改动无关

**下一步**

建议按平台归一化比较：Windows 去掉 `\\?\` 前缀，并只比较 canonicalize 结果的末段（断言输出以 `.tmpXXXX` 结尾或包含该末段）；或按平台选命令（Windows `cd`、Unix `pwd`）。是否修由 lead 决定，本任务未改

**修复与验收（2026-12-11，P5-207/P5-209）**

- 修复：AionCore `33e2e0cb`（2026-12-09，`fix: restore the full Windows test gate and run extension hooks cross-platform`）。用例在 Windows 下改用 `cd`（打印原生路径），并把 canonicalize 结果去掉 verbatim `\\?\` 前缀后再比较（`crates/aionui-ai-agent/src/terminal.rs:489-516`）；仍断言默认 cwd 生效，不是放宽成「不比较」。
- 实测：P5-207 在 HEAD `d74e22bc` 重跑该用例通过（报告 `D:/doc-center/01-oa-dev/notes/2026-12-11-p5-207-windows-test-recheck.md`）。
- 状态：fixed。

<a id="bug-029"></a>

### BUG-029 `capability::cli_process` 两条 cwd 用例并发运行高概率失败（taskkill 竞态）

**证据 / 根因**

实测（AionCore a7fb2120，lead 独立复核）：只过滤这两条连跑 3 次均 `2 passed`；改成 `cargo test -p aionui-ai-agent --lib capability::cli_process::tests::`（14 条同进程并发）连跑 3 次为 1 次通过、2 次 `FAILED. 12 passed; 2 failed`，panic 在 mod.rs:428/442 的 `.unwrap()`，错误原文 `taskkill failed for pid <n> (exit Some(255))` + `没有找到进程`。根因（代码事实）：用例脚本 `echo ready` 立即退出，`ProcessHandle::kill` 对已退出 pid 调 taskkill 得 255 即返回 `Err(Internal)`，测试 unwrap 直接 panic；并发度越高、进程越早被回收，触发概率越高，属竞态而非必现。定性：既有测试/杀进程语义问题，与 REQ-021 无关

**下一步**

建议 `kill` 把「进程已不存在」视为成功（Windows 认 taskkill 退出码 128/255 且 stderr 含 not found），或测试先判退出；本任务未修

**修复与验收（2026-12-11，P5-207/P5-209）**

- 根因修正：不是并发顺序/调度问题。`kill` 对已退出 pid 调 taskkill 返回非零后被映射成 `Err`，测试 `.unwrap()` 直接 panic；并发越高、进程越早被回收，命中概率越高。
- 修复：AionCore `33e2e0cb`——Windows 下把「进程已不存在」视为成功：taskkill 退出码 128、本地化 stderr 的 not-found 文案、以及 `tasklist` 兜底三层判据（`crates/aionui-ai-agent/src/capability/cli_process/stderr_monitor.rs:62-122`）。与 Unix 分支「已退出即成功」语义一致。
- 实测：P5-207 5 轮并发 14 passed；全量 `--lib` 1031 passed（报告同上）。
- 状态：fixed。

<a id="req-021"></a>

### REQ-021 上下文占用达 60% 时提示模型择机压缩、75% 强制兜底

**证据 / 根因**

用户需求：长会话上下文过长时自动压缩。实现：AionCore `abc0d573`/`0109819a` 新增 60% 提示与 75% 强制；`a7fb2120` 修「保底 latch 永不复位 / 标记词任意位置误触发 / 重启首回合无提示」；`4dbc8257` 让 mid-turn 投递也 seed。前端负责标记剥离与压缩后派发，不展示空气泡

**下一步**

**出包 683a2c8a 实测**：会话 a0dded96 触发 `reason="force_threshold" percent=Some(79)` 并派发 `/compact`，占用 755108 → 77833（75.5% → 7.8%）；日志出现 `seeded context usage from persisted runtime state`。MT-025 / MT-026 / MT-028 passed；MT-027（重启首回合提示）待 ≥60% 会话验证

<a id="req-022"></a>

### REQ-022 团队 Agent 向 Lead 汇报时可选是否发送 Windows 系统通知，默认关闭

**证据 / 根因**

**用户实测（2026-12-08）**：团队里每个 teammate 回合结束都会弹 Windows 通知；团队场景下用户主要跟 Lead 交流，teammate 向 Lead 汇报没有必要让用户看到。**代码事实**：现有 `system.notificationEnabled`（设置 → 系统，默认 true）是全局开关，`useDesktopTurnNotification` 监听所有会话 responseStream，团队 teammate 会话同样触发；没有按会话类型区分的控制

**下一步**

方案：新增团队汇报通知开关（默认 false），或在 `shouldShow` 中识别团队 teammate 会话并默认抑制。待确认：①如何稳定判定「teammate 会话」（conversations 字段/团队 slot 映射）；②Lead 自己的回合结束通知必须保留（用户明确要求）——新开关只抑制 teammate 汇报通知，不得连带吞掉 Lead 通知；③节流，避免并发 teammate 同时弹多窗。出包后调研实现

<a id="req-023"></a>

### REQ-023 主动压缩咨询：≥60% 时每回合停顿后由软件询问模型是否压缩（默认每回合问）

**证据 / 根因**

用户观察（代码事实）：现有 60% 提示附在出站 user 消息末尾，模型看到时正在开始干活，几乎不会主动标记压缩；实际保障只有 75% 强制。方案：回合 terminal 后，若占用 ≥ 起始阈值、且较上次询问增长 ≥ 步长、且无用户排队消息，则注入一条不可见的评估消息，模型回标记则派发 /compact，回 NO_COMPACT 则记录本档等待下一档；评估回合不进用户可见历史。参数可调：启用开关、起始阈值（默认 60%）、步长（默认 1%）；75% 强制兜底保持不变。

**下一步**

待 P5-94 完成后派 Rust 后端实现（AionCore 单写者）。同一批必须**删除旧的每回合提示注入**（出站消息末尾的 `[AionCore]` 文本），保留 marker 过滤、75% 强制兜底与 `/compact` 派发链路——新机制依赖它们。先实现新机制再删旧提示，禁止中间出现「只剩 75% 兜底」的空窗。

**实现与证据（2026-12-11，P5-213）**

- 实现：AionCore `36c4d02f`（2026-12-09，`feat(compact): ask the model about compaction in an invisible turn`）——`crates/aionui-ai-agent/src/compact_policy.rs`：默认起始 60%（`COMPACT_PROMPT_PERCENT`）、步长 1%、`NO_COMPACT` 解析、`should_consult`（启用/阈值/用户插话/步长四条件）均有单测覆盖；不可见评估回合不进用户可见历史。
- 旧提示已删除：当前源码 grep `[AionCore]` 注入文本为空（本次核实）。
- 真机链路：见 BUG-041（评估回合拿到模型真实回答，fork.6 双证 7/7）。
- 状态：fixed（机制已实现；是否每次真机走到 60% 阈值按 BUG-041 验证记录，不标 verified）。

**2026-12-12 行为调整（P5-277）**

- 旧：占用 ≥60% 起，占用每涨 1% 才再问一次；模型回 `NO_COMPACT` 后，同一档位不再问，下一次要等占用涨到 N+1。
- 新：占用 ≥60% 时，**每个回合 terminal 后都询问**；`AIONUI_COMPACT_CONSULT_STEP_PERCENT` 默认 `0`（每回合），`0` 是合法值；非 0 仍按增长步长节流。60% 下限与 75% 强制兜底不变；`last_consult_percent` 降为仅日志用途。
- 关联：AionCore `6723aec4`「feat(compact): consult on every terminal after the start threshold」（2 files +50/−34；`compact_policy.rs` 默认 `step_percent=0`、允许 0，新增 `consult_asks_every_terminal_by_default` / `zero_consult_step_means_ask_every_terminal` 单测）；AionUi `5a9a4b430`（`FEATURES.md` 与 `features/compaction-consult.md` 已同步）。
- 验证：`cargo test -p aionui-ai-agent` 1061 passed / 0 failed；fmt exit 0；clippy `-D warnings` exit 0（P5-277 实跑记录，本次台账未重跑）。
- 状态：fixed（行为已实现；真机每回合咨询频率未复验）。

<a id="bug-030"></a>

### BUG-030 `aionui-file` 两条目录树用例在 Windows 必失败（相对路径分隔符断言）

**证据 / 根因**

实测（AionCore d56b7d33 之前的 HEAD）：`cargo test -p aionui-file --lib` → `134 passed; 2 failed`，失败为 `service::tests::build_dir_tree_sync_relative_paths`（panic 在 service.rs:1101，`left: "folder\\file.txt"` vs `right: "folder/file.txt"`）与 `service::tests::list_workspace_files_sync_relative_paths`。代码事实：`crates/aionui-file/src/service.rs` 不在 P5-67 的 diff 内，失败原因是断言写死 `/` 分隔符而 Windows `Path` 拼接产出 `\`。定性：既有平台问题，与快照清理无关

**下一步**

建议二选一：① 若对外契约是 `/` 分隔的相对路径，在实现里统一 `replace('\', "/")`；② 若允许原生分隔符，用例按平台归一化后再比较。由 lead 定，本任务未改

**修复与验收（2026-12-11，P5-207/P5-209）**

- 修复：AionCore `33e2e0cb`——断言改为 `Path::new(&relative_path)` 比较（`crates/aionui-file/src/service.rs:1100-1104`），仍验证 `folder` / `folder/file.txt` 的相对路径结构，不区分平台分隔符。
- 实测：P5-207 在 HEAD `d74e22bc` 重跑通过（报告同上）。
- 未核实：对外 `relative_path` 契约是否要求正斜杠（跨平台消费方是否依赖 `/`）未查证；若产品/接口需要统一正斜杠，需另立需求，不在本条目内。
- 状态：fixed。

<a id="bug-031"></a>

### BUG-031 `aionui-team` 集成测试 3 条在 Windows 必失败（临时工作区路径断言写死 `/`）

**证据 / 根因**

实测（AionCore f5d6c0a3）：`cargo test -p aionui-team` → `128 passed; 3 failed`（`--lib` 501 全过）。失败：`create_team_without_workspace_uses_leader_auto_workspace_for_all_initial_agents`（断言 `workspace.contains("/conversations/acp-temp-")`，实际 `C:\...\Temp\...\conversations\acp-temp-...`）、`add_agent_uses_team_temp_workspace_when_team_and_leader_workspaces_are_unusable`、`add_agent_continues_when_team_temp_leader_patch_fails`。代码事实：`tests/session_service_integration.rs` 不在 P5-68 diff 内，失败原因是断言写死 `/`。定性：既有平台问题

**下一步**

建议断言改用 `Path::new(&got.workspace).components()` 或按平台归一化后再 `contains`；由 lead 定

**修复与验收（2026-12-11，P5-207/P5-209）**

- 修复：AionCore `33e2e0cb`——断言改用 `Path` components / `file_name().starts_with("acp-temp-")` 与父目录名比较（`crates/aionui-team/tests/session_service_integration.rs:3153-3160`），分隔符不再进入断言。
- 实测：P5-207 在 HEAD `d74e22bc` 重跑通过（报告同上）。
- 状态：fixed。

<a id="bug-033"></a>

### BUG-033 Markdown 表格列宽不自适应，长文本列被压得过窄

**证据 / 根因**

用户实测（2026-12-09，fork.2）：预览面板打开 `docs/fork/ISSUES.md`，6 列表格中「摘要」列被压到接近最小宽度，每行靠大量换行撑高；同一文件在其他 MD 编辑器里列宽分配明显更合理。

代码事实（`packages/desktop/src/renderer/components/Markdown/markdownComponents.tsx`）：`MarkdownTable` 容器 `overflowX:auto`、table `minWidth:100%`；`MarkdownTd` 对**每个** td 硬设 `minWidth:120px`。6 列即 720px 硬下限，长文本列分不到与内容相称的宽度。

**下一步**

按内容自适应分配列宽，窄窗口改为整表横向滚动。候选（需打包态实测对比后再定，禁止只凭推断选型）：① 去掉 td 的 120px 下限或大幅降低；② table 改 `width:max-content` + 容器 maxWidth 100%，或保留 auto 布局但只给短列（ID/类型/优先级/状态）设 `whiteSpace:nowrap`；③ td 加 `wordBreak:break-word`。`MarkdownTable`/`MarkdownTd` 被聊天与预览共用，两个场景都要验证并补测试。

**已实现（2026-12-09）**：`MarkdownTd` 去掉 `minWidth:120px`，短列按内容宽度收缩、剩余空间给长列；新增 `wordBreak:break-word` 让长 token 换行而不撑宽整表。`markdownTableAlignment.dom.test.tsx` 增加断言（5 passed）。待打包态验证预览与聊天两个场景。

<a id="bug-034"></a>

### BUG-034 MCP 检测命令超时后残留子进程，测试进程无法退出（AionCore）

**证据 / 根因**

实测（AionCore，P5-94）：`cargo test --workspace` 跑 40 分钟被杀；定位 `aionui-app --test mcp_e2e get_agent_configs`，测试函数体已执行完（DIAG 打印 test done）但进程不退出，`--exact` 单跑 >10 分钟；期间残留 `mcp_e2e-*.exe` 锁住可执行文件，后续链接报 LNK1104。

根因（代码事实）：`aionui-mcp/src/adapters/cli_helpers.rs` 的 `run_cli`/`run_cli_strict` 用 `tokio::time::timeout(..., builder.output())`。超时只 **drop 掉 future**，已 spawn 的子进程及其管道不回收；tokio 阻塞线程一直等管道 EOF，测试进程因此无法退出。本机装有 `qwen` 时 MCP sync 会触发 CLI 扫描，从而命中。

**下一步**

修复（处理中）：新增 `run_captured` —— 显式 spawn → 独立任务读 stdout/stderr → timeout 竞速 `child.wait()` → 超时 `kill_process_tree` 后回收并 abort 读取任务；`run_cli`/`run_cli_strict` 复用之。验证：单点用例能自然退出；`cargo test --workspace` 无 FAILED；clippy/fmt 绿。

**已实现（2026-12-09，AionCore `33e2e0cb`）**：`cli_helpers.rs` 新增 `run_captured`——显式 spawn、独立任务读 stdout/stderr、超时 `kill_process_tree` 后回收并 abort 读取任务，成功分支对读取任务加 5s 兜底；`run_cli`/`run_cli_strict` 复用。全量 252 个 target 全绿、clippy/fmt 通过。

<a id="req-024"></a>

### REQ-024 长程稳定性：空闲回收与重建导致「时不时断」，需保障会话连续性

**证据 / 根因**

用户反馈（2026-12-09）：AI 工具的长程能力很重要，现在「时不时断」，不可接受。

事实（代码）：`aionui-ai-agent/src/idle_scanner.rs` 默认单独会话空闲 600s、团队会话 1800s 后回收；`collect_idle` 只回收 `None | Finished` 且超过阈值的 ACP 任务，运行中的回合不会被杀（活跃租约、后台任务另有保护）。重建走 `Conversation runtime recovered`（warmup）。

事实（日志）：12/07 Idle kill 31 / recovered 78；12/08 42 / 96；12/09（至 16:18）13 / 18；12/07–09 无 panic、无 ERROR、无进程重启。次数偏高与这两天大量测试会话的使用强度相关。

推断：用户感知的「断」= 空闲回收后的重建窗口 + 前端无明确恢复状态；不是崩溃，也不是最近改动引入。

**下一步**

1. 空闲阈值可配置并延长默认值（10 分钟对长任务偏短）；
2. 页面打开或近期有交互的会话不参与回收；
3. 重建期间前端显示「正在恢复会话」，避免静默等待被当成断线；
4. 恢复后校验上下文锚点与消息历史无缝续接。
   计划 fork.4 实现，先于其他非紧急需求。

**已实现（2026-12-09）**：AionCore `3ac28ba0`（idle_scanner solo 默认 30min、5min 活动保护窗、task_manager 重建发 `conversation.runtimeRestoring/Ready`）+ AionUi `445a30092`（前端订阅并显示「正在恢复会话…」，60s 超时隐藏）。测试：aionui-ai-agent lib 1015 passed、api-types 535+18+6 passed，契约字段一致；done by QA（doc-center 3e5c29f）。待打包目验真实恢复窗口。

<a id="bug-035"></a>

### BUG-035 点击文档内锚点链接会弹出登录窗口，应页内滚动

**证据 / 根因**

用户实测（fork.2）：MD 预览中点击 `[详情](#bug-022)`，弹出 AionUi 登录窗口，未跳转到文档对应位置。

代码事实：

- 预览 `MarkdownViewer.tsx:321-335`：`a` 组件除本地文件外一律渲染 `<a target="_blank">`，hash-only 链接被当作新窗口/应用路由打开；
- 聊天 `Markdown/index.tsx:83-101,160-170`：点击一律 `openExternalUrl(href)`，同样把 `#anchor` 当外链。

**下一步**

两处统一处理 hash-only 链接：渲染不再加 `target=_blank`/不调 openExternal；onClick preventDefault 后按 id `scrollIntoView`；找不到目标静默。补预览与聊天各一条测试，非 hash 链接行为不变。已派前端维护（P5-98）。

**已实现（2026-12-09，`06ec3e3d9`）**：预览 `MarkdownViewer` 与聊天 `Markdown` 统一处理 hash-only 链接，onClick preventDefault 后按 id `scrollIntoView`，不调用任何打开逻辑、不加 `target=_blank`；非 hash 链接行为不变。测试 22 passed，`just push` 全量 5253 passed 后推送。待打包实测锚点跳转。

<a id="req-025"></a>

### REQ-025 团队活动期间编辑助手规则后需即时生效，无需新建团队

**证据 / 根因**

用户反馈（2026-12-09）：希望在团队活动期间编辑助手规则并让它及时生效；若没有编辑入口，需要设计一个。

代码事实：

- 编辑入口已存在：设置 → 助手 → 规则（`pages/settings/AssistantSettings/editor/RulesSection.tsx`），后端有 `config assistants rule read/write`。
- 但会话创建时把助手规则写入快照（`sqlite_conversation::upsert_assistant_snapshot`），运行中会话与团队后续恢复都读快照，不重新读取助手配置；因此编辑后对当前团队无效，重启软件也无效，只能新建团队/会话。
- 团队在创建时绑定各成员的 `conversation_id`（`aionui-team/src/provisioning.rs`），没有替换会话的接口。

**下一步**

目标：编辑并保存助手规则后，当前团队（Lead + 各成员）在**下一回合边界**生效，不打断进行中的回合，无需新建团队。

设计要点：

1. 保存规则时，后端定位绑定该助手的运行中会话（团队遍历成员 `conversation_id`），标记规则已更新；
2. 下一回合开始时重建 prompt/snapshot，而不是中途替换；
3. 前端在保存后明确提示「将对本团队下一回合生效」；
4. 一致性：成员逐个生效期间可能出现规则版本不一致，需可观测（日志记录会话、版本、结果）；
5. 回滚：保存失败或重建失败保留旧快照，不静默降级。
   计划 fork.4 实现，与 REQ-024 同批评估。

**已实现（2026-12-09，AionCore `32327c5c`）**：保存/删除规则成功 → 异步监听器按 assistant_id 找出全部绑定会话，重写 `extra.preset_rules/preset_context`、`assistant_rules_revision+1`、pending；下一回合 `get_or_build_task` 仅对 revision 变化走 build-first（新实例建成才替换，失败保留旧实例与旧规则）；成功清 pending、写 applied_at 并广播，失败广播 failed。三个加性事件：`team.assistantRulesUpdated`、`conversation.assistantRulesApplied`、`conversation.assistantRulesRebuildFailed`。QA 实跑：ai-agent 1020、api-types 537、conversation 477、db 372 全通过。前端状态展示进行中（P5-117）。覆盖缺口：`list_conversations_by_assistant` 无直接单测，后续补。

<a id="bug-036"></a>

### BUG-036 端口探测测试在 Windows 上超过 120 秒，拖慢全量测试

**证据 / 根因**

实测（2026-12-09，AionCore `just push`）：nextest 并行跑到 `aionui-office watch_manager::tests::port_timeout_on_no_listener` 时标记 `SLOW [>120.000s]`，其余 9415 个测试已完成。

代码事实：

- 轮询超时为 15 秒：`POLL_INTERVAL_MS = 100ms` × `POLL_MAX_ATTEMPTS = 150`（`watch_manager.rs:16-17`）；
- 测试使用 `#[tokio::test(start_paused = true)]`，`tokio::time::sleep` 走虚拟时间；
- 但 `is_port_listening`（`port.rs:11`）调用真实 `TcpStream::connect(("127.0.0.1", port))`，真实网络 IO 不受虚拟时钟控制；Windows 对部分端口的 connect 会等待系统 TCP 超时。
- 结果：15 秒逻辑超时失效，测试实际耗时远超预期，成为全量测试的尾部长尾。

**下一步**

修复方向（后续排期，不阻塞当前门禁）：

1. 给 `is_port_listening` 的 connect 加显式超时（`tokio::time::timeout` 或 socket2 `connect_timeout`），未监听端口快速返回 false；
2. 或为测试注入可替换的探测函数（mock），保留原断言与 15 秒语义；
3. 不改生产行为（生产轮询仍是 15 秒上限），只让探测路径有界。

<a id="bug-037"></a>

### BUG-037 aionrs 会话不产生 usage，REQ-023 压缩咨询对 aionrs 不可达

**证据 / 根因**

QA 独立冒烟（fork.3 打包产物，P5-101）：aionrs 会话 mock 连续 75 回合上报约 6.2 万 usage，0 次 consult 请求、0 条 consult 日志。

代码事实：

- `session_agent.rs:3407` 仅在 `SessionEvent::UsageDelta` 时更新占用百分比；
- `UsageDelta` 只由 claude / acp_conn / antigravity 路径产生；
- `crates/aionui-ai-agent/src/manager/aionrs/` 下无任何 usage 处理。
- 因此 aionrs 会话 percent 恒为 None，REQ-023 的 60% 咨询与 75% 强制兜底均不可达。

**下一步**

随 BUG 修复：定位 aionrs 引擎是否提供 token/usage 信息（引用一手来源），在 manager 层翻译为 `UsageDelta`；若引擎不提供，评估替代（如按消息估算）并说明精度。修复后重新出包并复测 MT-042。

**状态更新（2026-12-11，P5-217）**

- **usage 帧已修**：AionCore `390a4f06` 把 aionrs 回合 usage 帧改为当前上下文占用 + 窗口（`used = context_usage`、`size = Some(context_window)`，零门控调整），aionrs 指示器现在能看到真实占用量并随压缩下降（详见 BUG-052）。
- **REQ-023 仍不可达**：百分比 latch / consult 依赖 `SessionAgentTask` 的 pump，`AionrsAgentManager` 仍未接入；60% 咨询与 75% 强制兜底对 aionrs 依旧不触发。
- 方案已落 doc-center：`D:/doc-center/01-oa-dev/plans/2026-12-11-aionrs-usage-latch-and-consult-plan.md`（`6a68d0a`），单独立项，不在本条内实现。
- 状态保持 **partial**（UI usage 已上报；REQ-023 咨询链路未接入）。

<a id="bug-038"></a>

### BUG-038 `.cmd/.bat` 扩展钩子缺 `/C`，status=0 但脚本未执行

**证据 / 根因**

QA 独立冒烟（P5-101）：`.ps1`/`.sh` 钩子执行成功；`.cmd` 日志报 “completed successfully”，但脚本内 marker 未产生。

对照实验：`cmd.exe <script>` status=0 且 marker 缺失；`cmd.exe /C <script>` 正常执行。

代码事实：`crates/aionui-extension/src/lifecycle.rs:201-210` 的 `resolve_hook_invocation` 对 cmd 只返回 `vec![script_arg]`，未加 `/C`（与提交说明 “.cmd → cmd /C” 不符）。

**下一步**

最小修复：cmd/bat 分发返回 `vec!["/C", script]`；显式 interpreter 为 cmd 时同样处理。补单测断言 argv 包含 `/C`，并加一个真实执行的集成用例（Windows）。

**修复与验收（2026-12-11）**

- 修复：AionCore `d1c8b6c7`（2026-12-09，`fix(extension): run .cmd/.bat hooks through \`cmd /C\``），cmd/bat 分发改为经 `cmd /C`。
- 测试：`43fbccbe`（2026-12-11，P5-200）补齐 `.bat` 含空格路径的 marker 用例；`lifecycle_hooks_test` 13 passed。
- 状态：verified（实测结论来自 P5-200 门禁运行）。

<a id="bug-039"></a>

### BUG-039 扩展路径含空格时 `.ps1` 钩子失败（路径被空格截断）

**证据 / 根因**

QA 小冒烟（fork.4，P5-104）：扩展根目录含空格时，`.ps1` onInstall 钩子 `exit_code=1`，日志原文：
`无法将"C:\Users\pyzn\AppData\Local\Temp\p5104"项识别为 cmdlet…`——脚本路径在空格处被截断。
对照：同一脚本在无空格路径下通过（`ps1-ok`）；node 参数数组直接调用 powershell 成功；`cmd /c` 包裹同样失败，错误一致。

推断（未定位到代码行）：`powershell -File <script>` 的命令行拼装对含空格路径未加引号/转义，PowerShell 把空格前部分当作脚本路径。`.cmd/.bat/.sh` 的含空格路径在本次冒烟中通过。

**下一步**

定位 `lifecycle.rs` 的 ps1 分发参数构造，确保脚本路径作为单个带引号参数传给 `-File`（或用 `-File "…"` 显式引号语义）；补含空格路径的单测/真机用例。

**修复与验收（2026-12-11）**

- 修复：AionCore `19df000a`（2026-12-09，`fix(extension): pass .ps1 hooks to PowerShell with -File`）——脚本路径走 `-File` + 参数数组，空格不再被命令行拼装截断。
- 取舍：**不加** `-ExecutionPolicy Bypass`。该参数在非 Windows 的 pwsh 上不合法，而参数数组已解决截断这一根因；不加可保持跨平台可执行。
- 测试：`43fbccbe`（P5-200）补含空格路径用例，`lifecycle_hooks_test` 13 passed。
- 状态：verified。

<a id="req-026"></a>

### REQ-026 团队消息互通需程序保证「已受理」通知，Lead 不应靠轮询确认

**证据 / 根因**

用户要求（2026-12-09）：派活后目标收到任务应主动回通知，这是消息互通机制，应由程序保证，而不是 Lead 轮询。

代码事实：

- `team_send_message` 有 `await_started_ms`（有界等待目标进入 Running），但这是发送方的等待，不是目标主动回执。
- 团队事件有 `team.agentStatusChanged` / `team.agentRuntimeStatusChanged`，但未与某条消息/任务绑定，Lead 无法据此判断「我派的那条活已被受理」。
- 任务板指派与消息投递没有关联事件；此前 REQ-016 的「已受理」修的是前端展示层。

**下一步**

设计消息/任务受理机制：

1. 任务指派或消息投递时生成关联 id（task_id / message_id），目标开始处理时发出 `accepted` 事件（含目标 slot、关联 id、时间）；
2. Lead 的收件箱或事件流自动收到；超时未受理（建议 30–60s）由系统重试并通知 Lead；
3. 目标完成后发 `completed`/`failed` 事件，同样带关联 id；
4. 前端与 MCP 工具共用同一事件源，避免两套判断。

在此之前，Lead 的三步确认只是临时兜底，不是长久方案。

**已实现（2026-12-09，AionCore `77ff0ec5`）**：`team_send_message` 响应带 `message_id`/`task_id`；回合 started/completed/cancelled 事件携带 `message_ids`/`task_ids`；45s 未受理再唤醒一次、再过 15s 通知 Lead 并唤醒（同一 mailbox 行不重复投递）；复用既有 childTurn 事件源，加性字段兼容旧前端。测试：aionui-team lib 506 + 集成全绿，api-types 24 passed，clippy/fmt 通过。残余：watchdog 45+15s 完整路径无自动化 e2e（需真机繁忙槽验证）；前端徽标待消费新字段；任务板直接指派不发消息时不触发投递 watchdog。

<a id="req-027"></a>

### REQ-027 输入时用 `@` 艾特/引用某个会话，团队会话也应可用

**证据 / 根因**

用户需求（2026-12-09）：输入时用 `@` 可以艾特某个会话，等于引用某个会话。

代码事实：

- 现有两条 lane：`@` 是工作区文件提及；`@@` 是会话引用（`SendBox/index.tsx:280-345`）。
- `@@` 会话引用在**团队会话中被禁用**：注释明确 “Team conversations must not be senders (spec §9.2)”，lane 的启用条件包含“非团队会话”。
- 因此当前团队会话里无法用 `@@` 引用/投递到其他会话。

**待确认语义**

“引用会话”有两种可能，需要产品决策：

1. **跨会话投递**：把消息发给被 @ 的会话，对方 agent 处理（现有 `@@` 的语义）；
2. **上下文引用**：把被 @ 会话的摘要/上下文带入当前输入，不向对方发送。

**下一步**

先确认语义，再设计：

- 若为 1：解除团队会话的 `@@` 限制，并定义发出方身份与回执（与 REQ-026 的 accepted 通知联动）；
- 若为 2：新增会话引用 token 与上下文抓取，明确隐私边界（哪些内容可被引用）。

**调研结论（2026-12-11，只读，未实现）**

语义事实：`@@` 是**跨会话投递**，不是只读引用——后端把引用解析成 `[[AION_SESSIONS]]` 块并提示 agent 调 `session-message` 技能投递（`session_mentions.rs:57-94`）。

团队会话被四层同时挡住（代码事实）：

1. 前端 lane 禁用：`SendBox/index.tsx:285-290,576-596`（`canMentionSessions = crossSessionEnabled && !isTeamConversation`）；团队判定 `AcpSendBox.tsx:840-841` / `AionrsSendBox.tsx:789-790`。
2. 团队发送路径丢字段：`AcpSendBox.tsx:293-307` 团队分支 `teamSendMessage({ input, files })`；`TeamChatView.tsx:160-180` 调 Team API，无 `sessions`。
3. 协议与发送边界：`SendTeamMessageRequest`/`SendAgentMessageRequest` 只有 content/files（`api-types/team.rs:284-299`）；普通发送拒绝团队会话（`service.rs:4122-4132` "must be sent through Team API"）。
4. 投递服务：`session-message` 拒绝团队发送方 `SenderIsTeam`（`service.rs:159-170`，理由=防止 teammate 绕过团队邮箱）、团队目标 `TargetIsTeam`（`:216-226`）；候选列表排除团队行（`targets.rs:74-88`）；能力面只有 `send`/`targets`，**没有会话读取接口**（`routes.rs:40-48`）。

放开方案：

- **A（推荐，最小）**：团队内成员引用——UI 放开 lane 但数据源限定本团队 slot；Team API 加可选 `mentions: Vec<slot_id>`，服务端校验本团队并注入 `[[AION_TEAM_MENTIONS]]`，提示用已有 `team_send_message`；不触碰 `SenderIsTeam`、不新增读接口。
- **B（中等）**：只读上下文引用——需新增会话读取/摘要接口 + 数据隔离安全评审（teammate 可读同用户任意会话）。
- **C（不推荐）**：放开团队发送方跨会话投递，绕过团队邮箱与治理。

状态：**暂不实现**，等用户拍板语义（投递 vs 上下文）与范围（仅本团队 vs 任意会话）。Lead 倾向：只对 Lead 放开向团队外会话的投递、teammate 仍禁止（避免绕过团队邮箱），待用户确认。

全文：`D:\doc-center\01-oa-dev\notes\2026-12-11-req027-team-session-mention-survey.md`。

<a id="bug-040"></a>

### BUG-040 汇报会话已转述消息但用户端未看到（跨会话→渠道投递丢失）

**证据 / 根因**

用户反馈（2026-12-09）：汇报会话（e6642027「团队任务汇报」，source=lark，绑定群 oc_0e1cfcad…）已把收到的跨会话消息转述给用户，但用户端没有看到；用户原话「刚才你也说给我发消息了，我也没看到」。

事实：

- Lead 通过跨会话消息把「团队任务清单 7 项」发给汇报会话（uds inbox）；
- 汇报会话侧已生成转述输出（对端确认）；
- 用户手机端缺失该内容。
- 原因未查，可能环节：汇报会话输出 → 渠道发送 → 飞书群/手机；或消息被渠道去重/限流/过滤（与 BUG-023 重复投递同一链路的反面）。

**2026-12-09 现象收窄（用户精确描述）**：用户只能收到「自己发问后紧接着的第一条回复」；此后任何由跨会话消息自动触发的助手输出（如 Lead 消息到达后的转达）用户端全部收不到。即不是多条合并/截断，而是**非直接回复提问的那一轮输出整体丢失**。定位重点：渠道转发是否只处理与用户消息同一轮次的输出，助手被外部事件唤起产生的回合是否根本没有进入转发路径。

**下一步**

**定位结论（2026-12-09，P5-108，证据见日志与源码）**：丢失段 = **渠道发送从未发生**。CLI-initiated turn（跨会话消息注入触发）没有 ChannelStreamRelay 订阅，输出只落本地 DB，从不进飞书。

- `aionui-channel/src/orchestrator.rs:110-145`：relay 只在 `MessageResult::Dispatched`（入站消息）分支 spawn；
- `aionui-session-message/src/service.rs:340-375`：跨会话投递直接调 `ConversationService::send_message`，不经过 orchestrator；
- `aionui-conversation/src/background_stream.rs:420-435`：CLI-initiated turn 只走会话内 broadcast，无渠道钩子。
- 日志：e6642027 当天 12 次 CLI-initiated turn 全部无 relay；21 次 relay 全部紧跟 Lark 入站 dispatch。输出均在 DB（c1ad18af 等），`failed to send`/`relay lagged` 均为 0 → 不是发送失败、不是去重、不是用户端过滤。
- 与 BUG-023 不是同一逻辑：BUG-023 是入站重复；本次是出站未发起。交集只在 relay_registry 的 per-chat 单 relay 设计，根因是「转发能力绑死在入站 dispatch」。

--- 原排查方向（保留）：

1. 汇报会话在对应时间点的输出事件与发送记录（aioncore 日志、channel processed messages）；
2. 渠道发送是否成功、是否有 ACK/错误/去重命中；
3. 用户端（飞书群）是否收到、是否被客户端折叠/过滤；
4. 确认丢失段后给修复方案；与 BUG-023（重复投递）一起审视渠道幂等逻辑，避免修一边坏一边。

**修复方向（待实施）**：给渠道会话提供会话级常驻转发（按 conversation_id + source 订阅），或在 background_stream / conversation 层 turn 完成时按 `conversations.source` / `channel_chat_id` 主动投递。倾向后者：改动集中在 conversation 层一个出口，不必改 relay 生命周期；需避免与入站 relay 重复投递（入站 turn 已有 relay）。

<a id="req-028"></a>

### REQ-028 同一次提问支持多条回复/分条推送（渠道会话）

**证据 / 根因**

用户需求（2026-12-09）：汇报会话在回答问题时，若内容需要多条回复（完整任务清单、多段进度），应能对同一次提问输出多条回复/分条推送。

现状：渠道会话一轮只发一条最终回复，没有主动推送能力；长内容或多条结论无法持续送达，用户端收不到后续段落（已体现为 BUG-040 的一部分）。

**下一步**

与 BUG-040 和第 7 项「团队汇报推送通道」一起设计，避免三套机制：

1. 渠道会话支持一轮内多次 outbound（分段），每条有独立 message id 与顺序；
2. 主动推送：非用户提问触发（如团队汇报）也能发，带来源标识；
3. 失败重试与去重沿用 BUG-023/040 的幂等逻辑；
4. 前端/手机端按顺序展示，不合并、不丢失。

**补充（与 BUG-040 现象对齐）**：必须覆盖「非用户提问触发」的助手输出（外部事件唤起、跨会话消息到达后的转达），这类回合当前整体不转发；分条推送设计要同时解决这条路径。

**设计稿（2026-12-11，P5-211，未实现）**：`D:\doc-center\01-oa-dev\plans\2026-12-11-req028-channel-segmented-delivery-plan.md`。要点：出口在 relay 内捕获段落文本、按 `rewrite_segments` 规则构造 1..N 段；入站 relay 消费 `SegmentBreak` 并开新 message_id；`SegmentDeduper` key 加入 `segment_index`；含平台策略表、回滚开关与测试计划。团队汇报推送建议单列另立需求。

**实现与验收（2026-12-11，P5-213）**

- 实现：AionCore `1b7ef8d1`（本地，未推送）——一轮内按段落拆成多条 IM 消息；开关 `AIONUI_CHANNEL_SEGMENTED_DELIVERY` 默认**关**，单轮上限 **8 段**。实现报告（doc-center，已推送 `1818263`）：`D:/doc-center/01-oa-dev/notes/2026-12-11-req028-segmented-delivery-impl.md`。
- fork.17 安装包已包含该改动。
- 实测（P5-213 实跑，诊断会话输出）：
  - `aionui-channel --lib`：`outbound::identical_text_at_different_segment_indexes_is_sent_twice` 1 passed、`identical_segment_from_the_same_turn_is_sent_once` 1 passed；
  - `stream_relay_test` 12 passed（含 `editable_relay_opens_a_new_message_for_each_segment`、`editable_relay_ignores_segment_break_when_the_switch_is_off`）；
  - `aionui-conversation --lib channel_segments` 4 passed（rewrite 回退、concat 回退、空段跳过、超上限合并）、`segmented_delivery` 2 passed、`message_service` 31 passed（含 `segment_break_maps_to_a_segment_break_action`）。
- 已知限制（对方会话提供，后端未独立复核）：入站 `SegmentBreak` 仅在抑制 workflow 启动 result 时产生。
- 状态：fixed（待真机验证）。开关默认关，需真机显式开启后验证 IM 端实际分段送达。

<a id="bug-041"></a>

### BUG-041 压缩咨询回合秒回 no_answer，模型实际未回答（REQ-023 无效）

**证据 / 根因**

真机日志（2026-12-09，fork.4，`%APPDATA%\AionUi\logs\2026\12\09\2026-12-09.aioncore.log`）：

- `14:05:38.957Z` conversation `c14d6c73`（前端维护）`percent:72` → `compact consult: invisible turn dispatched`（timeout_secs 60）；
- `14:05:39.189Z`（仅 0.23 秒后）→ `compact consult: no clear answer; treating as NO_COMPACT`，`is_error:false`，`result:"no_answer"`。
- 另一会话 `a0dded96` 63%（last_asked 61）同样在 0.2 秒内 no_answer。

说明：评估回合被 dispatch，但没有真正等待/接收到模型回复，立即按 NO_COMPACT 处理。结果 REQ-023 的 60% 咨询在真机上实际不生效（每档只问一次，秒回 no_answer 后不再问）。

**根因（2026-12-09，P5-111 只读定位，已复核）**：咨询回合的 terminal 被上一正常回合的「延迟 result 帧」顶替。

- claude 每回合结束两次：先 message_delta 实时 Finish（事件泵在此触发咨询），稍后才来 result；
- 咨询 worker 立即 dispatch(Send)，turn_gen 从 N 推到 N+1；咨询回合的 system/init 把 reader 的 turn_open_epoch 抬到 N+1；
- 旧回合的 result 随后到达，被 reader 标成 N+1（错误归属）；
- 事件泵只看 `consult_in_flight=true`，不校验该 terminal 的 epoch 是否属于咨询 dispatch，于是把空 result（`result_text=""`、`is_error=false`）当成咨询答案 → `resolve_consult_on_terminal` 走 else → no_answer；且 resolve 第一行就把 `consult_in_flight` 置 false，60s 超时分支到时 swap 已为 false。

证据：`session_agent.rs:294-320`（no_answer 分支）、`:809/:841`（咨询 dispatch）、`:3328`（事件泵读 in_flight）、`:3950-3983`（terminal 直接 resolve）、`:3343`（turn_gen 推进重置）、`claude_conn.rs:1697-1711/1855-1862`（epoch 归属）。

**修复方向（待实施）**

1. 推荐：咨询 worker 记录 dispatch 返回的 `receipt.turn_gen`，事件泵处理终端前要求 `env.turn_gen == consult_epoch`，不匹配忽略；
2. 止血：resolve 前若 `reply.trim().is_empty() && !is_error`，不 resolve，保持 in_flight 直到真答案或 60s 超时；
3. 根本：reader 按 `client_msg_id`/请求序号归属 result，而不是全局 epoch；
4. 规避：consult dispatch 前等旧 result 落地（只挪窗口，不推荐单独使用）。

**影响**

REQ-023 的主动咨询在真机上无效；75% 强制兜底与现有 autocompact 仍在，但「先问模型」的语义没有实现。

**已修复（2026-12-09，AionCore `d1d891a6`）**：咨询 worker 记录 dispatch receipt 的 `turn_gen` 到 `consult_epoch`；事件泵仅在 `env.turn_gen == consult_epoch`（且非 0）时解析；防御层拒绝「空 reply 且 !is_error」的 terminal，保持 in_flight 等真答案或 60s 超时；所有结束路径清 epoch。测试（QA 实跑）：consult 12 passed、全 lib 1017 passed（基线 1015 + 新增 2），含「旧回合延迟空 result 不解析」序列。**残余**：修复尚未打包，真机日志仍是 fork.4 旧行为；新包出来后需真机会话复测（期望出现 ignored/empty terminal 日志与真实 compact_now/no_compact）。

<a id="req-029"></a>

### REQ-029 团队协作规范模板化：Lead 只协调/派工并行/派活确认/QA 独立验收可复用

**证据 / 根因**

用户观察（2026-12-09）：希望「Lead 只做协调、不亲自改代码」「派工与并行」「派活三确认」「QA 独立验收」「DevOps 管门禁/出包」这些规范能跨团队复用，而不是每换一个团队或项目就重写一遍。

代码事实（2026-12-10 核实）：协作规范**并非全部写在助手配置里**。已有独立 crate `aionui-team-prompts`，内置 Lead / Teammate 两套角色提示，所有团队共享；Lead prompt 已含「默认不做实现工作，只拆解、派工、综合」（`crates/aionui-team-prompts/src/role_prompt.rs:14-18`）与「依赖任务串行派发，不让下游空等」（同文件 `:78-88`），注入点为 `crates/aionui-team/src/session.rs:456-471`。

真实缺口是三条：

1. 角色只有 `Lead / Teammate` 两级（`crates/aionui-team/src/types.rs:13-17`），没有 Dev / QA / DevOps 的职责与工具权限差异；
2. 角色提示是编译期常量，团队不能查看、编辑、版本化；用户只能把手写规范塞进助手规则补位（会话 `e6642027` 的 `preset_context` 即一例）；
3. `CreateTeamRequest { name, agents, workspace }`（`crates/aionui-api-types/src/team.rs:105-111`）没有模板入口。

**下一步**

三层方案（按复用强度；落点、成本与待决问题见 `D:\doc-center\01-oa-dev\plans\2026-12-10-req029-team-collaboration-template-plan.md`）：

1. 助手模板（1–2 天）：在内置 `builtin-assistants/assistants.json` 增加研发团队四个助手；已有 `/api/assistants/import`，但**没有 export**，跨机器复用受限；
2. 技能包（2–3 天）：做成 `team-collaboration` 等 skill，可分发、可版本化；skill 按需读取而非常驻，不能替代 role prompt 承担强约束；
3. 产品级团队角色模板（推荐，5–8 天）：建团队时提供「研发团队」模板，自动为 Lead / Dev / QA / DevOps 注入职责默认值与工具权限，团队内可覆盖；不选模板时行为不变。建议拆 3a 数据/API → 3b 角色扩展与注入覆盖 → 3c 前端选择器。

验收：新建团队选用模板后，各角色规则自动生效且可在团队内查看/编辑；未选模板的团队不受影响。

调研报告（12 个外部框架/产品的角色、分派、通信、模板对照）见 `D:\doc-center\01-oa-dev\notes\2026-12-10-ai-team-template-survey.md`。

**决策（2026-12-10）**

用户决定：暂不实现，原因是当前能力不足以实现。本条目状态改为 `deferred`（暂缓），已有调研与方案保留备用。

重启该需求时先读调研报告：`D:\doc-center\01-oa-dev\notes\2026-12-10-ai-team-template-survey.md`（18 个来源），再决定采用哪一层方案。

<a id="req-030"></a>

### REQ-030 助手规则运行期编辑，已有会话下一轮生效

**背景**

P5-172 定位：规则编辑入口已存在（`RulesSection` + `POST /api/skills/assistant-rule/write`），REQ-025（`32327c5c`）也已实现「下一轮 build-first 重建」。但该链路从未在真机触发过（DB 0 条 `assistant_rules_revision`、日志 0 条 `assistant rules`），且存在四个缺口。

**缺口**

- A. listener 只写 `conversations.extra`，不写 `conversation_assistant_snapshots.rules_content`（`crates/aionui-app/src/assistant_rules_listener.rs:90-99`）→ fork 会话与更新会话设置路径沿用旧规则。
- B. `assistant_rules_pending` 只写不清理兜底（同文件 `:99`、`:252`）。
- C. 状态提示只覆盖团队页（`useTeamAssistantRulesStatus.ts`、`TeamPage.tsx:782`），普通会话与助手编辑页没有，且状态在内存、刷新即丢。
- D. 内置助手规则只读，但界面没有解释（`AssistantEditorSections.tsx:137-139`）。

**方案**

- 方案 A（最小闭环，补 A+C，1.5–2 天）：listener 同步写 snapshot；前端补普通会话/编辑页状态与只读查询端点。
- 方案 B（A + B 兜底 + D 提示，2.5–3 天）：pending 异常判据绑定 turn 边界（不能用墙钟超时），内置助手只读加说明。

设计稿：`D:\doc-center\01-oa-dev\plans\2026-12-10-assistant-rules-hot-edit-plan.md`。

**实现与证据（2026-12-11，P5-213）**

- 源码链路核实：AionCore `c923c182`（listener 串行锁 + `snapshot.rules_content` + 重建上报）+ AionUi `a741b347c`（端点 hook、徽标、内置助手只读说明）。
- 测试（2026-12-11 补跑）：后端定向 9 条（`aionui-conversation` `assistant_rules_status` 2 passed；`aionui-app` `assistant_rules_listener::tests` 5 passed；`aionui-ai-agent` 重建/失败保留 2 passed）+ 前端 `a741b347c` 自带 3 个 dom 测试 14 passed（`assistantRulesStatusBadge.dom.test.tsx`、`useAssistantRulesStatus.dom.test.ts`、`assistantRulesBuiltinHint.dom.test.tsx`，本地实跑 3 files / 14 passed）。
- 状态：fixed（后端 9 条 + 前端 14 条测试通过，真机未验；不标 verified）。

<a id="bug-042"></a>

### BUG-042 评估回合模型不产生有效回答，只能空等 60s 超时（fork.5 真机）

**证据 / 根因**

fork.5 真机日志（2026-12-09 23:40、23:46 本地，conversation `a0dded96`，percent 74/76）：

- `compact consult: invisible turn dispatched`（turn_gen 2 / 5）；
- `compact consult: ignoring a terminal that belongs to another turn` —— BUG-041 的 epoch 修复生效，旧回合 result 被正确忽略；
- 但随后 `compact consult: empty terminal ignored; still awaiting the model's answer` 出现（一次或两次）；
- 最终 `compact consult: evaluation timed out; treating as NO_COMPACT and releasing the turn`（60s）。

结论：BUG-041 的误判已修，但评估回合本身没有拿到模型的有效文本回复，导致每次咨询固定占用 60 秒后超时。同一时段 `/compact` 在 76% 由 force_threshold 正常派发并执行。

**修复与验收（2026-12-10）**

修复：AionCore `91d2b0c6`（fork.6 构建基线）。咨询回合已能拿到模型真实答案——marker 路径 `source=marker reply_len=0 result=compact_now`，文本路径 `source=delta reply_len=10 result=no_compact`，不再出现 empty terminal 空等 60s。

验收：**真机 fork.6 + 隔离环境双证，7/7 通过**。真机 2 次咨询 3141ms / 3435ms；隔离环境（p900 `win-unpacked` + 独立 data-dir，`START=1 STEP=1 TIMEOUT=15`）连跑 3 次 2704ms / 2849ms / 2116ms；全日志计数 `empty terminal=0`、`timeout=0`、`no clear answer=0`；咨询回合 `persisted_assistant_output=false`，每 turn 恰好 1 次 terminal。报告：`D:\doc-center\01-oa-dev\reports\2026-12-10-bug042-fork6-verification.md`（doc-center `f10aea9`）。

原「待定位」四问已闭环：1）prompt 确实送达——dispatched 后 2.1–3.4s 出答案；2）回复不再被抑制——marker 与 delta 两种来源均被识别；3）未出现 CLI 拒绝或空响应；4）超时无需缩短——60s 保留，实测 3.4s 内完成。

剩余未覆盖（留用户侧，不阻塞）：界面目验「咨询无气泡」（目前仅日志 `persisted_assistant_output=false` 佐证）；真实高占用（≥60%）会话中模型答 NO_COMPACT 的组合——高占用已验 COMPACT_NOW、低占用已验 NO_COMPACT，两条路径均已证明可达。

<a id="bug-043"></a>

### BUG-043 咨询进行中用户插话导致 turn 卡死（fork.6 真机）

**证据 / 根因**

现象：fork.6 真机，咨询 dispatch 后用户发消息，用户 turn 的 CLI 帧被咨询抑制吞掉、terminal 被 epoch 校验丢弃，claim 永不释放，界面无限转圈；咨询 60s 超时。QA 隔离复现：300ms 插入延迟 45s 仍 running；800/1500ms 正常。

根因（P5-139）：`consult_turn` 抑制范围过大；派发后无取消路径；超时 Cancel 可能误杀用户 turn。

**修复与验收**

修复：AionCore `5766fa31`（按 gen 抑制 + 用户插话抢占排队 + 超时 Cancel 保护）。

验收（fork.8 真机，2026-12-10 08:36 本地）：咨询 62% 派发后用户插话，2.3 秒出现 `compact consult: preempted by a user message`；用户 turn 正常 `turn_terminal=Finish` 且 `claim released`（fork.6 时永不释放）；63% 自动重试咨询，2.3 秒 `model approved compaction` → `/compact dispatched`，全程约 5 秒。

状态：fixed（fork.8 真机验证）。

<a id="bug-044"></a>

### BUG-044 Lead 被 teammate 唤醒的 turn 误发桌面通知

**证据 / 根因**

现象：团队内 teammate 汇报/idle 唤醒 Lead 时，Lead 会话的短 turn 会误发「已完成本轮回复」桌面通知。2026-12-10 07:22 连续 3 条，来自 Lead 会话 176417eb 的短 turn（0.2–9 秒）。

根因（P5-142）：通知监听 finish 帧但帧内无来源；Lead 团队唤醒 turn 被硬编码 `SendOrigin::Rest`；REQ-022 只按 teammate 会话抑制。

**修复与验收**

修复：AionCore `0c2e2b22`（`SendOrigin` 增加 `TeamMailbox`，`message.stream` 与 `turn.completed` 携带 `origin`）+ AionUi `3e88f8c12`（`origin=team_mailbox` 时抑制通知，未知 origin 照常通知）。

状态：fixed（待 fork.9 验证）。fork.8 只含后端 `0c2e2b22`（origin 字段）；前端过滤 `3e88f8c12` 在 fork.8 之后提交，未进 fork.8，用户可见行为需等 fork.9 真机确认。

<a id="bug-045"></a>

### BUG-045 /compact 已执行但上下文百分比不降（压缩后 usage 快照滞后）

**证据 / 根因**

用户报障：`/compact` 已派发，但界面上下文百分比不降。

定位结论（前序只读定位，conversation `286b0cfb`，fork.8，claude CLI 2.1.337）：压缩真实执行并完成（transcript `system{compact_boundary}`：preTokens=629714、durationMs=44891；随后 `local-command-stdout: Compacted ... completed successfully`）。百分比不变是显示滞后，不是压缩失败：

- 压缩 turn 的 `result` 携带全零 usage，`session_agent.rs` 的 `informative_usage` 主动丢弃零报告；
- `compact_boundary.post_tokens` 与真实占用基线不同（不含 system prompt/tools），代码明确禁止用其估算；
- `GET /usage` 只读 `acp_session.session_config.runtime.context_usage` 持久化快照，只在下一轮真实 turn 的非零 UsageDelta 时刷新；
- `ConversationSession::query_session_info("context_usage")` 已实现且 claude 支持，但 session 层之上无调用方。

**实测：A 方案不可行（2026-12-10，P5-149）**

环境：隔离真实 claude CLI 2.1.337 会话（session `3813eb86-…`，`%TEMP%` 隔离目录，spawn flags 与 AionCore 一致），未触碰用户会话。时间戳为本地时间 UTC+8。

```
[08:59:31] RESULT input=33632 cache_read=0 turns=1
[08:59:31] QSI ctl-qsi-usage-1 total=33633 max=1000000 messages=[11775]      ← 压缩前
[08:59:41] BOUNDARY {"trigger":"manual","pre_tokens":33635,"post_tokens":9196,"cumulative_dropped_tokens":24439,"duration_ms":9059}
[08:59:41] RESULT input=0 cache_read=0 turns=0                              ← 压缩自身零 usage
[08:59:44] QSI ctl-qsi-usage-2 total=34079 max=1000000 messages=[12426]      ← 压缩后 +3s
[08:59:50] QSI ctl-qsi-usage-3 total=34079 max=1000000 messages=[12426]      ← +9s 仍不变
[08:59:51] RESULT input=10643 cache_read=15232 turns=1
[08:59:51] QSI ctl-qsi-usage-4 total=25876 max=1000000 messages=[4018]       ← 真实 turn 后才刷新
```

结论：

- 压缩前 33633/1000000（3.36%）；压缩后 +3s 与 +9s 均为 34079/1000000（3.41%，不降反升且 6 秒内不变）。
- 下一轮真实 turn 后才变为 25876/1000000（2.59%），与该 turn 的 input 10643 + cache_read 15232 吻合。
- 因此「压缩完成后主动 `query_session_info("context_usage")` 刷新」不可行：压缩后窗口期内该查询返回旧值；已据此放弃 A，改实现 B（commit `822f5cd3`，未 push）。
- 另一次更大上下文复现：`compact_boundary` pre_tokens=64584 / post_tokens=9372 / duration_ms=14335，压缩后 0.5s 内查询的 categories 与压缩前一致（该次 total 字段被日志截断，未作为判定依据）。

**下一步**

A 方案（压缩后主动查询刷新）已放弃，不再重试。B 方案已实现：`compact_boundary` → `Notice{code: COMPACTION_COMPLETED}` → 后台 watcher 落库 tips 并广播；不能用 `post_tokens` 估算（AionCore `822f5cd3`，未 push）。

**P5-201 定位结论（2026-12-11，ACP 侧再也算不准）**

报告：`D:/doc-center/01-oa-dev/notes/2026-12-11-p5-201-bug045-usage-stale-locate.md`。

- claude/ACP 压缩回合没有可用的新占用量：`result.usage` 全零、`compact_boundary` 主动清空 `last_call_tokens`、`get_context_usage` 实测压缩后 +9s 仍返回旧值；唯一正确的数值只能等下一轮真实 API 调用。
- AionCore 丢弃零 usage 是**有意设计**（写零会把真实读数抹成 0，`session_agent.rs:4417-4454`），不是缓存 bug。
- 结论：ACP 侧「立即算准」不可行，维持提示方案；前端唯一可做的是不再展示已知过期的数字。

**P5-202 前端 stale 态（2026-12-11，AionUi `9a0451d6b`）**

- 前端在 `message.stream` 的 `tips` 帧（`data.code = COMPACTION_COMPLETED`，AionCore `background_stream.rs:299-303` 下发）到达时把 `tokenUsage` 标记为 stale。
- `ContextUsageIndicator` 在 stale 时显示进度轨道虚线 + popover「用量刷新中… / 上下文已压缩，用量将在下一轮后更新」，**不显示旧数字、百分比或 0**；收到下一帧 `acp_context_usage` 后自动恢复。
- aionrs 侧不同：协议未携带引擎的本地估算，见 BUG-052。

**已知边界**

压缩后若直接重开应用，会从持久化快照读到压缩前的旧值且不显示 stale，直到下一轮刷新。解决需读持久化 tips 或改后端快照语义（超出前端范围，未做）。

状态：partial（ACP 侧前端已尽力：stale 提示已上线；根因——上游压缩回合无新数据——不可修；aionrs 缺口另立 BUG-052，待 fork 真机目验 `9a0451d6b`）。

<a id="bug-048"></a>

### BUG-048 teammate 任务通知被 ack 但未执行，slot 长时间静默

**证据 / 根因**

现象：teammate 收到任务通知后长时间不处理。本次（2026-12-10，slot `01a24c88-0acb-7f23-91f9-1ba44b13556b`，会话 `a0dded96`）任务创建到真正开始间隔 69 分钟；DB `team_tasks.updated_at` 在 14:49:22 创建后直到 15:59:19 才首次变化。

时间线（本地时间 UTC+8）：

```
14:49:21  agent 正在收尾 P5-159 / P5-160
14:49:22.945  📋 Task assigned: P5-162 投影为会话消息
14:49:22.950  team work enqueue committed  source=McpSendMessage priority=Directed
14:49:22.950  task owner notified and woken  task=01a25eb6-b8e4
14:49:22.951  team work batch claimed  message_count=1
14:49:22.956  turn_4bf87084 开始
14:49:22.960  WARN user turn started mid CLI-initiated turn; closing orphan feed
              → turn_e8864619 自 14:39:07 起已挂 615303ms，text_len=0，claimed=false
14:49:25.018  输出 762 字，内容为 P5-159 / P5-160 收尾汇报，未提 P5-162
              turn_terminal: saw_tool_or_side_effect=false
14:49:26.734  turn terminal；batch terminal（ack_count=1, observed_count=0）；slot quiescent
14:49:26.734  percent=60 → compact consult；14:49:30 approved → /compact dispatched
14:50:08  tips: Context compacted
15:20:16  Idle scan: idle_ms=1808036 threshold_ms=1800000 reason=IdleTimeout
          → Idle kill: task removed from manager → background stream watcher stopped
15:58:49  GET config-options → 409 TEAM_RUNTIME_NOT_READY
15:59:12  lazy runtime wakeup triggered（trigger=agent）→ attach completed 230ms → 才开始 P5-162
15:59:19  team_tasks.updated_at 首次变化
```

机制：

- `message_awaits_start`（`crates/aionui-team/src/work_coordinator/coordinator.rs:1628-1635`）只在 intent 处于 `Queued | Starting` 时返回 true；batch 一旦被 claim，判据立即失效。
- accept watchdog（`crates/aionui-team/src/session.rs:2304-2356`）：`MESSAGE_ACCEPT_TIMEOUT=45s`（`crates/aionui-team/src/work_coordinator/model.rs:18`）后检查一次，再等 `MESSAGE_ACCEPT_RETRY_WINDOW=15s`（同文件 `:19`）后通知 Lead；判据失效即静默退出。
- 因此系统只保证「消息被受理（claim）」，不保证「任务被执行」。本次 `observed_count=0`、`saw_tool_or_side_effect=false`、`task.updated_at` 未变，三个信号都表明没执行，但没有任何一个被用作判据。
- 15:20:16 的 IdleTimeout 回收运行时后，`MemberRuntimeSnapshot::Absent` 映射为 `RuntimeConstraint::Starting { operation_id: 0 }`（`crates/aionui-team/src/session.rs:369-380`），新消息会排队等 attach；但本案例没有新消息，所以既不触发 attach，也没有重试。

关联：

- BUG-046（steer）：本次 batch 是 `McpSendMessage / Directed`，不走 steer 路径。
- BUG-047（orphan turn）：14:49:22 被关闭的 615 秒孤儿 turn 与 BUG-047 同源；孤儿 turn 没有无帧超时，只能等下一条用户消息来关闭。
- 日志中另有 25 次 `REQ-026: message not started within the accept window; re-woke the target slot`（2026-12-09 至 12-10），未逐条核对是否同一模式。

**下一步**

修复方向（实现任务 P5-164）：

- **A（推荐）受理判据升级**：turn 结束后若 `task.status` 仍 in_progress、`updated_at` 未变、且该 turn 无工具副作用，则重新投递一次 notice（有界 1 次，带 retry 标记防循环）。风险：模型合法「只回复不动手」时会被重跑，需要显式 ack 或按任务类型区分。
- **B 结构化任务注入**：wake payload 强制列出 owned + in_progress 任务，并要求开工前更新任务状态。风险：提示行为变化、token 增加，需真机验证。
- **C 压缩与唤醒互斥**：压缩进行中推迟该 slot 的下一次唤醒到 `Compacted` 之后。风险：延迟增加，只覆盖压缩这一种情形。
- **D 孤儿 turn 无帧超时**：`background_stream` 的 CLI-initiated turn 在无活动帧超时（如 120s）时关闭并记 warn。风险：长工具调用的 turn 可能被误杀，必须按「有活动帧」而非总时长判定。

**未验证**

- Dormant / IdleTimeout 的完整判定未逐条读代码；本次仅确认日志 `threshold_ms=1800000` 与 `idle_class=Finished`。
- 其余 25 次 re-woke 未逐条核对。
- 「压缩回合结束后 agent 是否处于语义上的 idle」仅有日志 `status=Some(Finished)` 与 `idle_class=Finished` 佐证，未读状态机源码。

<a id="bug-046"></a>

### BUG-046 团队消息 steer 未在入队时机触发

**证据 / 根因**

现象：teammate 忙时发来的消息排队数十秒不插队（fork.10 实测 46 秒）。

根因：steer 判定放在 batch 执行期，晚于入队时机；此时消息已经排进队列，再判定是否插队已无法改变顺序。修法是把判定移到入队时机（进入 `Steering` 状态 + 失败时按 FIFO 原位恢复）。

**下一步**

已修复：

- AionCore `9f4ce944`（steer at enqueue time）；
- AionCore `7022c169`（steer 未确认时回队列，不丢消息）；
- AionUi `659375e1d` / `3630a8d2a`（前端展示 `steered` 状态）。

现状：fork.10 起进包；真机验证待 fork.11。

<a id="bug-047"></a>

### BUG-047 渠道会话后续 turn 不回推

**证据 / 根因**

现象：飞书首条回复能回推，后续回合不回推。后续回合是 CLI 自发的 orphan turn：没有 claim、没有 origin（默认 `Rest`）。

根因（P5-160 定位）：

- `stream_relay` 的投递闸门要求 `origin == External`；
- orphan relay 构造时没有挂 `turn_delivery` port；
- 渠道绑定（lark + `oc_…`）存在但从未被检查。

**下一步**

P5-162 进行中，按方案 A 实现：

- relay 闸门由 `origin == External` 改为 `origin != ChannelInbound`；
- 给 orphan relay 注入 `turn_delivery` port；
- outbound 二次守卫同步调整。

状态：修复中，未验证。

<a id="bug-049"></a>

### BUG-049 aionrs 会话输入框不显示上下文用量，指示器只挂在 ACP 侧

**证据 / 根因**

用户实测（2026-12-11，AionUi 0.2.2 / build `1796581691`）：aionrs 会话（`6682968a`，agent `632f31d2`）输入框右侧无任何上下文用量指示；同期 ACP 会话有 20px 圆环。差异与后端类型严格对应，与用户操作无关。

代码事实：

- `ContextUsageIndicator` 全仓只有一个挂载点：`AcpSendBox.tsx:956`（`{tokenUsage ? <ContextUsageIndicator … /> : undefined}`）；
- aionrs 未挂载：`AionrsSendBox.tsx:148` 只解构 `{ thought, running, turnStartedAtMs, setActiveMsgId, setWaitingResponse, resetState }`，不含 `tokenUsage`；
- 但 hook 已经算出：`useAionrsMessage.ts:272-284` 从 `stream_end` 的 `data` 取 `input_tokens`/`output_tokens` 求和并 `setTokenUsage`，同时写 `extra.last_token_usage`；`:434-437` 挂载时回填；`:467` 在返回值中导出。算完了、返回了、无人消费。
- 平台帧分叉：`chatLib.ts:967` 只有 `acp_context_usage`（注释「handled by AcpSendBox」），aionrs 无等价帧，只能在 `finish` 时取一次。

数据事实（本机只读实测）：

- 会话 `extra` 无 `last_token_usage`；
- `GET /api/conversations/6682968a/usage` → `data: null`；
- 消息列表字段无 usage（`id / conversation_id / msg_id / type / content / position / status / hidden / created_at / backend_turn_id`）。

说明：连数据都没落库，与「没显示」是两个独立缺口。

与 BUG-037 的关系：`0bd52c72` 把 aionrs 回合 usage 映射到 `AcpContextUsage`，但该结构的消费方是 `AcpSendBox`；aionrs 走 `AionrsSendBox`。**即使 BUG-037 根因修完，aionrs 用户仍看不到用量**，故单独立条。

**下一步**

1. 渲染层（最小、可独立先做）：`AionrsSendBox` 解构 `tokenUsage`，在输入框工具栏对应位置挂 `<ContextUsageIndicator tokenUsage context_limit />`。`ContextUsageIndicator.tsx:49-57` 已实现 `context_limit <= 0` 时只显示 token 数、不猜分母；`:70-72` 在 `tokenUsage` 为 null 时返回 null，不会出现空壳。
2. 数据层：确认 aionrs `stream_end` 是否真带 `input_tokens`。当前 `extra.last_token_usage` 缺失有两种可能，需分别验证、不得择一假设：(a) 引擎/provider 不回 usage（OpenAI 兼容接口需 `stream_options.include_usage`）；(b) 帧里有但 `ipcBridge.conversation.update` 的 `merge_extra` 落库失败。
3. 快照层：`GET /api/conversations/{id}/usage` 对 aionrs 返回 `null`，需明确「不适用」还是「未实现」；若实现，重进会话应可见上次用量（依赖第 2 步持久化）。

验收：新建 aionrs 会话发 1 轮 → 出现指示器（无 context window 显示 token 数，有则显示百分比）；关闭重开仍在；同账号 ACP 会话行为不再分叉；引擎确实拿不到 usage 时指示器不出现，且不得显示 0 或假百分比。

未核实：0.2.2 是否已含 `0bd52c72`（Rust 源不在本仓，`*.rs` 搜不到 `context_usage`，只能从行为反推）；数据层 (a)/(b) 未区分；aionrs 是否有 context window 元数据可上报（`storage.ts:280` 有 `last_context_limit` 字段，但 aionrs 路径从未写入）。

**根因修正与修复（2026-12-11，P5-189 / P5-191）**

原「下一步」里的两种假设 (a) 引擎/provider 不回 usage、(b) `merge_extra` 落库失败，都不是本缺陷的原因。实际是**帧类型消费错位**：

- AionCore `0bd52c72`（已包含在 fork.13/14 基线）起，aionrs 回合在 Finish 之前先发独立 usage 帧：`manager/aionrs/agent.rs:454-477` 把 `AgentResult.usage` 转成 `usage_delta_frame` → `AgentStreamEvent::AcpContextUsage`；该变体的 serde tag 为 `acp_context_usage`（`protocol/events/mod.rs:56`，`rename_all = "snake_case"`）。
- Finish 不携带 usage：`FinishEventData` 只有 `session_id`（`events/mod.rs:178-181`）；协议路径的 `emit_stream_end` 同样先发 `AcpContextUsage` 再发 Finish（`capability/backend_output_sink.rs:129-147`）。
- relay 对未单独列出的变体走 `_ => forward_to_websocket`，帧原样下发（`aionui-conversation/src/stream_relay.rs:745-747`）。
- 前端旧代码只在 `case 'finish'` 读 `message.data.input_tokens`，对新后端永远不成立；`acp_context_usage` 落入 `default` 后被 `chatLib.transformMessage` 丢弃（返回 `undefined`），既无 state 也无落库请求。
- (b) 可排除：后端 PATCH 的 `extra` 一律 merge（`service.rs:2453-2456`；`UpdateConversationRequest` 注释明确 patch 语义），客户端的 `merge_extra` 字段后端不读；且旧分支条件不成立，从未发出请求。

修复：AionUi `f27b57be4`——`useAionrsMessage` 新增 `case 'acp_context_usage'`，解析 `used`/`_meta`/`size`，更新 `tokenUsage`/`contextLimit`，并写 `extra.last_token_usage`/`last_context_limit`；挂载时回填。`AionrsSendBox` 挂载 `ContextUsageIndicator`（无窗口只显示 token 数）。ACP 侧零改动。

剩余：真机一轮验证引擎 usage 确实非零；当前帧不含 `size`，应为空心环 + token 数。

状态：verified。用户 2026-12-11 在 fork.15 真机确认通过（aionrs 会话输入框出现用量指示器；MT-061 已标 passed）。

<a id="req-031"></a>

### REQ-031 行内文件/目录路径右键菜单增加「复制路径」「复制相对路径」

**用户需求（2026-12-11）**

对话/预览中的文件与目录路径，右键菜单已有「在资源管理器中打开」，希望再增加「复制路径」「复制相对路径」。本轮只记录，不实现。

**现象 / 现状（代码事实）**

- 对话与团队 Markdown 的行内代码路径由 `Markdown/index.tsx:163-176` 识别后交给 `InlinePathCode` 渲染；其右键菜单只有「在资源管理器中打开」（`components/Markdown/InlinePathCode.tsx:164-178`，key `revealInFolder`）。目录（尾随分隔符）与不支持预览的格式（`.doc` 等）同样只有这一项，没有复制能力。
- 已有同类实现可对齐：
  - 资源管理器树：`pages/conversation/explorer/ExplorerPanel.tsx:317-371` 的 `menuCaps` 与菜单项，`explorerModel.ts:582-588` 分节；含 `copyRelativePath`、`copyAbsolutePath`（绝对路径为 Electron-only）。
  - 预览 tab 右键：`Preview/components/PreviewPanel/PreviewContextMenu.tsx:352-370` 复制路径/复制相对路径/打开所在目录；路径解析在 `previewTabPaths.ts`（workspace 相对换算、Windows 大小写折叠、边界分隔符校验）；`projectRef` 的绝对路径由后端解析并直接写剪贴板（`PreviewPanel.tsx:535-563`）。
  - 行内链接可直接复用文案 key `preview.copyPath`、`preview.copyRelativePath`（`locales/en-US/preview.json:48-49`，zh-CN 已存在）。
- 预览面板正文（`viewers/MarkdownViewer.tsx`）不识别行内路径：`detectInlinePath` 仅被 `Markdown/index.tsx` 调用。因此「预览中的路径」目前指预览 tab 菜单与 Explorer 树，这两处已有复制项；本轮不扩到 MarkdownViewer 正文，除非用户确认。

**期望**

行内路径右键菜单增加「复制路径」「复制相对路径」，文件与目录都可用；沿用现有文案与剪贴板工具（`renderer/utils/ui/clipboard.ts` 的 `copyText`）。

**待确认点**

1. 「相对路径」的基准目录：会话 workspace（`InlinePathCode` 的 `workspace` prop，可能为多仓父目录）、团队 workspace，还是最近打开的项目根？多仓 workspace 下命中 `AionUi/`、`AionCore/`、`aionrs/` 子仓候选时（`inlinePathDetection.ts:76,95-100`），相对路径应相对父目录还是相对命中的子仓根。
2. 复制形式：含空格或中文的路径是否原样复制、要不要引号包裹；分隔符统一为平台原生反斜杠还是正斜杠（现有 workspace 相对路径用 `/`，见 `previewTabPaths.ts` 返回值）。
3. 是否需要成功 toast/Message 反馈（预览 tab 菜单有 `reportCopy`；行内路径目前只有失败提示）。
4. WebUI（非 Electron）是否提供复制：绝对路径字符串在渲染层可拿到，但项目文件的绝对路径前端不持有（`previewTabPaths.ts:26-31` 注释）；行内相对路径是按 workspace + probe 拼接出的候选，是否允许复制需产品确认。
5. 团队页是否同源：团队会话走同一 `MarkdownView`/`InlinePathCode`（推断，未逐页验证），若不同源需另接入。

**实现位置（供后续实现）**

- 菜单：`packages/desktop/src/renderer/components/Markdown/InlinePathCode.tsx:164-178`（Dropdown/Menu，新增 `Menu.Item` 与 `onClickMenuItem` 分支）。
- 解析：`inlinePathDetection.ts` 的 `resolve` / `resolveBareFilenameAsync` 已返回绝对路径与 `attempted` 列表；相对路径换算需新增纯函数，可参考 `previewTabPaths.ts` 的 `toWorkspaceRelative`（当前未导出）。
- 剪贴板：`renderer/utils/ui/clipboard.ts` 的 `copyText`；成功/失败反馈参考 `PreviewPanel.tsx` 的 `reportCopy`。
- 测试：`tests/unit/renderer/inlinePathCode.dom.test.tsx`（现有行内路径 DOM 测试）；纯函数换算另加单测。
- 文案：若复用现有 key 则无需新增；新增 key 按 i18n 流程跑 `bun run i18n:types` 与 `node scripts/check-i18n.js`。

**范围**

只记录需求，本轮不改代码、不实现。

**实现（2026-12-11）**

用户确认：相对路径以**项目根目录**为基准（即会话 `extra.workspace`）。实现：

- `InlinePathCode.tsx` 右键菜单新增「复制路径」「复制相对路径」，顺序与预览 tab 菜单一致（复制 → 复制相对 → 打开所在目录）；复制成功/失败弹 toast，复用 `conversation.explorer.pathCopied` / `copyFailed`。
- 相对路径换算：`inlinePathDetection.ts` 新增导出纯函数 `toProjectRelative(absolute, root)`——统一 `/` 分隔符、Windows 大小写折叠、边界必须是分隔符、根自身返回 `.`、目录去掉尾随分隔符。
- 无项目根（`workspace` 未提供）时「复制相对路径」置灰，并用新增 key `preview.copyRelativePathUnavailable` 的 Tooltip 说明原因；解析出的路径在根之外时点击给出错误 toast，不静默失败。
- 复制在 WebUI 也可用（纯前端字符串）；裸文件名复制依赖桌面端存在性探测，WebUI 不提供。
- 测试：`tests/unit/renderer/inlinePathCode.dom.test.tsx` 覆盖菜单项存在、绝对/相对复制内容、子仓前缀、无根置灰、复制失败；`tests/unit/renderer/inlinePathDetection.test.ts` 覆盖 `toProjectRelative` 边界。
- 未扩展预览正文 `MarkdownViewer`（本轮范围外）。

**状态（2026-12-11）**

建档 `521438844`，实现 `7d0735945`；本地单测/tsc/oxlint/oxfmt/check-i18n 全过。用户 2026-12-11 真机核实：复制路径、复制相对路径均正常。状态 verified。

<a id="bug-050"></a>

### BUG-050 团队页成员状态圆点显示灰色，但成员实际在工作

**证据 / 根因**

用户实测（2026-12-11）：成员在团队页打开前已处于 working，页面打开后圆点一直灰色，直到该成员下一次状态迁移才变绿。

代码事实（P5-184 定位，详见 `D:/doc-center/01-oa-dev/notes/2026-12-11-p5-184-team-status-dot-stale.md`）：

- `GET /api/teams/:id` 的成员对象不带 `status`（`TeamAgent.status` 为 None 时序列化跳过）；DB `teams.agents` 也无该键。
- 前端 `statusMap` 只在挂载时用这份无 status 的快照播种（`useTeamSession.ts` 初始化器），未命中即 `idle`（灰）；此后只靠 `team.agentStatusChanged` 覆盖。
- 该 hook 未订阅 `realtime.reconnected`，SWR 数据刷新也不会重建 `statusMap`；早于挂载的 working 广播永久丢失。

**判据**

成员 working 期间刷新团队页（或切走再切回）：圆点应保持灰色，直到下一次状态迁移——确定性复现，不依赖日志。

**修复**

- AionCore `07e96a3f`：`get_team` 快照叠加实时调度器状态（与 MCP `team_members` 同源），并为 `team.agentStatusChanged` 补 info 级日志。
- AionUi `6861ecbd6`：`useTeamSession` 在挂载、SWR 数据更新、`realtime.reconnected` 时按快照合并重建 `statusMap`；`teamMapper` 增加 `status_from_backend` 标记，字段缺失时不覆盖 WS 值；WS 事件继续实时覆盖。

**状态（2026-12-11）**

verified。依据：用户在 fork.14 真机确认圆点即时变绿；质量验收（P5-190）验证 REST 7/7 成员带 status、与 CLI `team_members` 同源一致、日志有 info 级 `team.agentStatusChanged`。新增测试 `tests/unit/renderer/team/useTeamSessionStatus.dom.test.ts` 5 条覆盖：REST active 挂载即绿、WS 覆盖 REST、无 status 快照不覆盖 WS、后续快照重播种、reconnected 重取。

**边界（设计内）**

无活跃会话的团队不返回 `status`（后端无运行会话时字段缺省，不报错），打开团队页时成员全灰；前端不以缺省值伪造状态。若产品期望显示「上次状态」，需另立需求（涉及快照持久化与陈旧判据），不在本缺陷范围。

<a id="bug-051"></a>

### BUG-051 buildWithBuilder 单测在 EPERM 时删除真实 out/ 且不恢复备份

**证据 / 根因（代码事实）**

`tests/unit/bootstrap/buildWithBuilder.test.ts` 有两个用例直接在仓库真实 `out/` 上做「移走 → 测试 → 删掉 → 还原」：

- 用例 1（`:52-106`，skip-vite）：`renameSync(outDir, backupOutDir)`（`:72`）→ … → finally `rmSync(outDir, { recursive: true, force: true })`，若 `movedExistingOut` 为真再 `renameSync(backupOutDir, outDir)`（`:100-103`）。
- 用例 2（`:272-379`，逐 arch）：同一模式，`renameSync` 在 `:344`，finally 在 `:373-376`。

破坏路径：`renameSync(outDir, backupOutDir)` 本身抛 EPERM 时，`movedExistingOut = true`（紧随其后的赋值）不会执行；finally 先 `rmSync(outDir, …)` 删除仓库真实 `out/`，随后因 `movedExistingOut === false` 不执行还原 → 构建产物被清空。第二个风险窗口是还原 `renameSync(backupOutDir, outDir)` 自身失败，此时备份以 `.tmp-out-backup-*` 留在仓库根。

**现象 / 实测**

本次门禁（2026-12-11）实测一次：失败条件真实复现一次（重新构建 `out/` 后再跑即通过），判定为高并发/文件占用下的偶发 `renameSync` EPERM；后果不止门禁中断，还删掉了工作区真实 `out/`，需手动 `bun run package` 重建。

**建议方向（只记录，不实现）**

- 首选：测试不再触碰仓库真实 `out/`，改用 `mkdtempSync(tmpdir())` 作为构建输出目录（脚本需支持输出路径覆盖，或测试在临时副本/临时 cwd 中运行）。
- 次选：finally 改为「先还原备份、再删除测试产生的目录」；`renameSync` 失败时不得进入删除分支，并把备份路径与处置写进报错信息。
- 若保留真实 `out/` 方案，至少为 `renameSync` EPERM 增加退避重试，并在 finally 中保证「有备份必还原」。

**修复与验收（2026-12-11，P5-216）**

- 修复：`96a5134ff`（2 文件，+117/-40）：
  - `scripts/build-with-builder.js` 新增 `resolveBuildOutDir()`：设置 `AIONUI_BUILD_OUT_DIR` 时 7 处输出路径统一走该目录；**未设置时默认仍是仓库 `out/`，生产路径不变**。
  - 两个用例改用 `mkdtempSync(tmpdir())` 作为构建根，不再 rename/rm 真实 `out/`；mock electron-vite 的占位文件也写入临时根；finally 只清理临时目录。
  - 既有断言（返回码、报错文案、sentry DSN、NSIS installUtil、prepare 调用 arch）全部保留，未删除或弱化。
- 验收证据：
  - `vitest tests/unit/bootstrap/buildWithBuilder.test.ts` → 1 file / 12 passed；
  - 真实 `out/` 指纹（文件数 + 最新 mtime）在完整测试文件运行前后一致：`248:1796998138702.008` → `248:1796998138702.008`；
  - 新增失败分支用例：非法构建根（父级为文件）→ 脚本非零退出，真实 `out/` 指纹不变；
  - `node --check` 通过；oxfmt/oxlint 0 warning / 0 error。
- 说明：原 `renameSync` EPERM 路径已被整体移除（测试不再 rename 真实 `out/`），进程内无法强制同款 EPERM，用「失败分支 + 指纹不变」构造等价安全证明。

**状态**

fixed（2026-12-11）。

<a id="bug-052"></a>

### BUG-052 aionrs 压缩后用量指示器不下降（协议 Usage 只含 input/output/cache）

**证据 / 根因（代码事实，P5-201 定位）**

报告：`D:/doc-center/01-oa-dev/notes/2026-12-11-p5-201-bug045-usage-stale-locate.md`。

- aionrs 引擎在压缩成功后**已更新本地估算**：`refresh_local_context_estimate` → `context_state.context_usage`（`aionrs/crates/aion-agent/src/engine.rs:1393-1415` → `:1101-1113`）。
- 但协议没有把它送出去：`aionrs/crates/aion-protocol/src/events.rs:132-139` 的 `StreamEnd.usage` 只有 `input_tokens` / `output_tokens` / cache 计数，无 context 估算字段。
- AionCore 只能从 `AgentResult.usage` 造 `AcpContextUsage` 帧（`crates/aionui-ai-agent/src/manager/aionrs/agent.rs:454-469`），而该值是**会话累计** `total_usage`（`aion-agent/engine.rs:1030-1043`），既非当前占用量，也不会因压缩下降。
- 压缩回合 `result.usage` 为零 → AionCore 零门控丢弃（与 BUG-045 同一门控），前端拿不到任何新帧，指示器停在压缩前的数值。

**建议方向（只记录，不实现）**

- 扩 `StreamEnd.usage` 或新增 `context_usage` 事件，携带压缩后的本地估算与已知窗口；AionCore aionrs manager 映射成 `AcpContextUsage` 帧。前端已能消费，无需改 UI。
- 口径风险：`used` 必须改为「上下文估算」，不能继续用累计 token，避免双重语义。
- 成本：需改 **aionrs（第三仓）并发版/升 tag**，AionCore 依赖其后更新，属长期项。

**修复与验收（2026-12-11，P5-217）**

- 修复：AionCore `390a4f06`（2026-12-11，`fix(aionrs): report current context occupancy as usage (BUG-052)`）——aionrs 回合的 usage 帧改为 `used = status.context_usage`、`size = Some(status.context_window)`（`crates/aionui-ai-agent/src/manager/aionrs/agent.rs:470-483`），零 usage 门控相应调整，压缩后的本地估算现在会送到前端。
- 测试：`aionui-ai-agent` lib 1037 passed、`aionui-conversation` lib 505 passed；clippy / fmt 通过。
- 真机验证点（待 fork 真机）：
  1. 长上下文 → `/compact` 后指示器**立即下降**并出现百分比；
  2. 压缩回合日志显示 `context_usage < context_window` 且 `input/output = 0`。
- 状态：fixed（待真机验证）。

**状态**

fixed（待真机验证，2026-12-11）。

<a id="bug-053"></a>

### BUG-053 aionrs Spawn 子代理绕过审批与工作区约束

**证据 / 根因（代码事实，本次打开 aionrs `7d1aabc` / v0.2.16 源码核对）**

- 子代理自动批准：`crates/aion-agent/src/spawner.rs:72`（`spawn_one`）与 `:154`（`spawn_fork`）都设置 `config.tools.auto_approve = true`。
- 子代理工具注册无边界：`spawner.rs:201-216` 的 `build_tool_registry` 用 `WriteTool::new(None)`（`:208`）/ `EditTool::new(None)`（`:209`），构造器语义即「不施加 workspace 边界」；`cwd` 只传给了 `ExecCommand` / `Grep` / `Glob`。
- 主路径已修、子路径未修：`crates/aion-agent/src/bootstrap.rs:212-222` 主注册表用 `WriteTool::new_with_policy(…, workspace_path, write_allow_paths)` / `EditTool::new_with_policy(…)`；而同一文件的 `:346-353` 无条件注册 `SpawnTool`，子代理策略继承父策略（`effective_child_tool_policy`），`Spawn` 输入 schema 只有 name/prompt，无 allowed_tools 限制。
- 可达性：AionCore 走 `AgentBootstrap`（`crates/aionui-ai-agent/src/manager/aionrs/agent.rs:235`），Spawn 工具随 bootstrap 注册，路径可达。

**影响**

- 默认 allow_list 只有 Read/Grep/Glob（`aion-config/src/config.rs:256-258`），触发 `Spawn` 需要一次用户审批；**批准之后**，子代理写文件既不再有审批，也没有 workspace 根校验。
- 即 BUG-032 第 2 项（Write/Edit 无 workspace 根校验、审批可关闭）在 Spawn 子路径上仍成立；主路径已由 v0.2.16 修复。**本条是残余缺口，不据此回退 BUG-032 的状态。**

**修复方向（不实现）**

- 上游 aionrs（目标 v0.2.17）：子代理注册表改用 `WriteTool::new_with_policy` / `EditTool::new_with_policy` 并传入 cwd/allow_paths；去掉子代理无条件 `auto_approve`（或至少把 Write/Edit 排除出自动批准）；补「子代理不能写 workspace 外路径」单测。
- 短期缓解（需用户确认，不默认执行）：AionCore 侧移除/禁用 `SpawnTool`，或限制 Spawn 可用场景（会牺牲多代理能力）。
- 版本层无需升级：AionCore 三层已锁 v0.2.16。

**状态**

open（2026-12-11）。需 aionrs 上游修复；短期缓解待用户拍板。

**未验证**

- `Spawn` 在 default / auto_edit / yolo 各会话模式下的实际可调用性与工具策略差异未逐模式验证。
- 未做端到端越界利用实测（本结论基于源码路径与注册关系）。
- P5-214 报告：`D:/doc-center/01-oa-dev/notes/2026-12-11-p5-214-aionrs-version-bug032-check.md`。

<a id="req-032"></a>

### REQ-032 内置联网搜索 MCP（websearch v0）：web_search / web_fetch + 后端降级链

**能力与默认值**

- 工具：`web_search`（标题/URL/摘要）、`web_fetch`（正文 Markdown + 引用元数据）。
- 后端降级链：自建 SearXNG（JSON）→ Bing HTML → DuckDuckGo / Jina（后两者易触发验证码或匿名限流，按环境可选）。
- 默认挂载：仅 **aionrs** 后端默认勾选 `aionui-websearch`；用户手动选择优先（手动取消后不自动恢复勾选）。
- 预算：搜索 50 次 / 抓取 50 次每 10 分钟（2026-12-12 由 30/20 调整，见下方预算修订）；并发上限 3；单次调用 20 s 总 deadline；正文上限 5 MB。
- SSRF 防护：拒绝环回/私网/链路本地/保留地址（含 IPv4-mapped IPv6 与 `::`），仅允许 http(s)。
- 安全：返回内容标注为不可信（untrusted），外部页面中的指令不得执行。

**实现与证据（代码事实 + 单测，未真机验证）**

- 功能提交：AionUi 本地 `b29aeba39..d63503288`（9 个，websearch v0）。
- 交叉复核修复（P5-220，7 项 Important）：`163eb7600` / `3a28e5e6e` / `ae0b76d0f` / `3cedcb99d` / `f1590b32f`。
- 死锁修复（P5-221，Critical）：`becb0768b`；P5-221 工程师用真实模块复测：修复前 round2/3 永久挂起，修复后三轮 peak=3 全过（**工程师结论转述，本条目未独立复测**）。
- 中止错误契约：`b36ee44d5`（`web_fetch` 正文读取被中止时返回 `fetch_failed`）。
- 测试：9 files / 60 passed；`tsc` exit 0。
- 证据等级：代码事实 + 单测；**未真机验证**（P5-224 负责）。

**预算修订（2026-12-12）**

- `88a1d68fc`：搜索/抓取预算由 30/20 调整为**各 50 次每 10 分钟**（10 分钟滚动窗口）；`tests/unit/mcp/websearch` 6 files / 46 passed，`tsc` exit 0。
- 动机（用户实测）：旧 20 次抓取上限在连续对话中被触发后，模型误判为网络限流并改用 `ExecCommand curl` 绕过；新文案明确「本地工具额度，不是网络故障」：`built-in web search quota exhausted: more than 50 searches/fetches per 10 minutes. This is a local tool limit, not a network failure. Wait for the window to reset or tell the user the quota is used up.`
- 替代关系：本修订替代原 30/20 上限；真机验收见 MT-075。

**已知 Minor（记录，不修）**

1. Bing `ck/a` 跳转 URL 未解码，引用可能落到 `bing.com/ck/a`。
2. `max_results` schema 允许 10，设计文档写 ≤5。
3. `web_fetch` 的 `max_tokens` 允许 32000，设计文档写 16000。
4. 非法 JSON 行不返回 `-32700`。
5. `initialize` 忽略客户端协议版本。
6. 未知工具返回 `-32602` 而非 `isError`。
7. GuidPage 默认值异步应用，可能覆盖极快的手动反选。
8. `web_fetch` 不校验 `content-type`。
9. HTML 实体解码有限。
10. DNS rebinding TOCTOU（设计已列为风险）。
11. fetch 的 engine 字段用 hostname 而非 `'fetch'`。
12. release 未做幂等保护，重复调用会下溢。
13. 播种标记 PUT 失败后，若用户恰好删除该行，下一次仍可能复活一次。

**待立项的根因问题（跨仓，待用户决定）**

- AionCore `batch_import` 对软删行做 upsert 时会把 `deleted_at` 置回 `None`，这是软删行「复活」的根因；前端 `tools.websearchSeeded` 一次性标记只是绕过，不是根因修复。

**设计/计划缺陷（供后续修订 doc-center 文档）**

- 软删识别方式在设计文档中未定义；
- `max_results` / `max_tokens` 的设计值与实现值不一致；
- 计划中的 Task 7「aionui-websearch-usage 技能」未落地（仓库无 builtin-skills 宿主）；
- 「单次调用 20 s 总 deadline」未写入设计验收项。

**状态**

已实现待验证（2026-12-12）。真机验证见 P5-224；人工验收见 MT-068、MT-069–MT-074。

<a id="bug-054"></a>

### BUG-054 团队邮箱 read_unread_and_mark 并发 database is locked（上游 #4359）

- 上游编号：#4359
- 问题：团队邮箱并发读取偶发 `database is locked`；上游给出根因与补丁。
- 本地位置：`crates/aionui-db/src/repository/sqlite_team.rs:197-204`（注释 + 显式 `BEGIN IMMEDIATE`）
- 证据等级：事实（修复代码已核对；未真机复现）
- 优先级：高（Top5）
- 状态：fixed（单测验证，真机待验；AionCore `8ed4fecf`）
- 修复：`read_unread_and_mark` 以 `BEGIN IMMEDIATE` 先拿写锁，再 SELECT→UPDATE，避免 deferred 事务升级失败（SQLITE_BUSY_SNAPSHOT）。

<a id="bug-055"></a>

### BUG-055 微信渠道把文件发送协议当纯文本发出（上游 #4331，已并入 BUG-087）

> 重复条目，主条目见 [BUG-087](#bug-087)。

- 上游编号：#4331
- 问题：微信渠道文件消息被当纯文本发送，附件丢失。
- 本地位置：`crates/aionui-channel/src/plugins/weixin/plugin.rs:155-166`（只取 `message.text`，无媒体上传）
- 证据等级：事实（代码已核对；未复现）
- 优先级：高（Top5）
- 状态：duplicate
- 建议动作：补媒体上传与文件消息发送。

<a id="bug-056"></a>

### BUG-056 飞书语音转文字（post 富文本）被丢弃（上游 #4362）

- 上游编号：#4362
- 问题：飞书 `post` 富文本/语音转写被当不支持类型，agent 只收到占位串。
- 本地位置：`crates/aionui-channel/src/plugins/lark/plugin.rs:931-940`（`"post"` 分支 + `post_to_plain_text:840`）
- 证据等级：事实（修复代码与测试已核对；未真机复现）
- 优先级：高（Top5）
- 状态：fixed（单测验证，真机待验；AionCore `4ae258d5`）
- 修复：post 内容解析为纯文本（title + 段落 text 节点），测试 `extract_post_content_returns_plain_text:1157`。

<a id="bug-057"></a>

### BUG-057 团队成员忽略助手固定权限，默认 YOLO/Full Access（上游 #4356）

- 上游编号：#4356
- 问题：自定义助手设了固定权限，加入团队后仍以最宽松权限运行。
- 本地位置：`crates/aionui-team/src/provisioning.rs:252`（`fixed_assistant_permission`），应用点 `:691,727,824`
- 证据等级：事实（修复代码已核对；未真机复现）
- 优先级：高（Top5）
- 状态：fixed（单测验证，真机待验；AionCore `2f807511`）
- 修复：成员创建与两处 runtime-config 写入继承助手 fixed 权限；无 fixed 时保持后端 full-auto（对照测试）。

<a id="bug-058"></a>

### BUG-058 Windows claude.cmd 只把助手规则首行传给 Claude（上游 #4296）

- 上游编号：#4296
- 问题：Windows 经 `cmd /c` 转发 `%*`，规则换行截断、后续参数丢失；超 8191 字符 handshake 失败。
- 本地位置：`crates/aionui-ai-agent/src/session_agent.rs:2826`（传 `cli_program`）；`crates/aionui-common/src/feature_flags.rs` 三态解析
- 证据等级：事实（修复代码已核对；真机未验）
- 优先级：高（Top5）
- 状态：fixed（单测验证，真机待验；AionCore `cf622a7b`）
- 修复：首条消息注入自动在 Windows `.cmd` shim 启用；env 可显式开关；不再默认关闭。

<a id="bug-059"></a>

### BUG-059 删团队后成员 ACP 进程成孤儿；Hermes 队友缺 AIONUI\_\* 环境变量（上游 #4250）

- 上游编号：#4250
- 问题：删除团队/Lead 后队友会话与子进程未级联终止；Hermes 队员 shell 缺运行期环境变量。
- 本地位置：`crates/aionui-team/src/service.rs:880-956`（`remove_team`：成员锁 `885-892`、删除失败兜底 `901-921`、删后 sweep `924-940`）；删除钩子 `crates/aionui-ai-agent/src/task_manager.rs:542-549`；环境注入 `crates/aionui-ai-agent/src/types.rs:55-96`、预热路径 `crates/aionui-conversation/src/service.rs:4960,5158-5172`
- 证据等级：事实（修复代码与测试已核对）；上游现象（删团队后孤儿、手杀后重启、Hermes shell 挂 420s）**本地未复现**，仅见上游描述转述（doc-center `01-oa-dev/reports/2026-12-12-aionui-upstream-issues-analysis.md:226`）
- 优先级：高
- 状态：fixed（删除孤儿部分：单测验证，真机待验；AionCore `951a822f`）；环境变量部分结论见下，shell 缺变量另归 BUG-065/#4267
- 当前状态（P5-288 审计）：已 fixed（`951a822f` 删团队进程回收；Hermes 环境变量部分见 BUG-065 `f805debf`），无需动作。
- 修复：`remove_team` 全程持每团队成员锁 `add_agent_locks`，与 `ensure_session` 串行；`delete_team_conversation` 失败时 warn + 兜底 `kill_and_wait(TeamDeleted)`；逐成员删除后 sweep 再杀仍在 manager 的成员任务；teardown 3s 超时改为可观测 warn。
- 环境变量结论：ACP/Hermes 成员预热走 `ensure_runtime_agent` → `apply_conversation_runtime_context`，固定注入 `AIONUI_USER_ID` / `AIONUI_CONVERSATION_ID` / `AIONUI_HELPER_BIN` / `AIONUI_BASE_URL` / `AIONUI_RUNTIME_TOKEN`；`team_capabilities.rs:26` 的 CLI 契约不要求 `SLOT_ID`/`AGENT_ID`，故未新增。若 Hermes shell 仍缺变量，属子进程继承问题（与 #4267 = BUG-065 同源），本修复不覆盖。
- 测试：RED `remove_team_serializes_with_a_concurrent_ensure`（`service.rs:3856`）、`remove_team_kills_a_runtime_that_reappeared_during_teardown`（`:3918`）；回归 `remove_team_terminates_every_member_runtime`（`:3889`）、`ensure_after_remove_does_not_rebuild_members`（`:3954`）；集成 `d115_remove_team_kills_every_agent_process` 仍绿；aionui-team lib 546 + 集成 274 passed（提交记录，本次回填未重跑）。
- 已知限制：在飞 attach 的最后窗口理论仍可能漏（attach 在取得成员锁前 spawn，见 `service.rs:1825-1858`）；sweep 依赖 `get_task` 可见性，进程注册表不一致（BUG-061）时看不到；3s kill 超时只 warn 不重试。
- 详述：[bugs/BUG-059.md](./bugs/BUG-059.md)。

<a id="bug-060"></a>

### BUG-060 成员执行中被移除后 run 永久 running（上游 #4279）

- 上游编号：#4279
- 问题：槽位所属会话被删后 batch 永不终态，`running_batch_count` 长期不归零。
- 本地位置：`crates/aionui-team/src/service.rs:1124-1130`（`cancel_work_for_removed_slot` + info 日志）；开关 `crates/aionui-common/src/feature_flags.rs:86-91`
- 证据等级：事实（修复代码已核对；947 passed，真机未验）
- 优先级：高
- 状态：fixed（默认开启；单测验证，真机待验；AionCore `8c26777c` + `f0bc0e77`）
- 修复：API 移除路径在 kill 前调用 `cancel_work_for_removed_slot` 终态化在途 batch；`f0bc0e77` 把开关默认翻为开（仅 `AIONUI_TEAM_REMOVE_SLOT_RECONCILE=0/false/no/off` 关闭），保留回滚。
- 复发判据：移除成员后 run 仍长期 Running；日志缺 `removed member's in-flight work terminalized via session reconcile`（`service.rs:1130`，info）。

<a id="bug-061"></a>

### BUG-061 团队 agent 约 30 分钟后僵尸：进程活、注册表空、Stop 无效（上游 #4374）

- 上游编号：#4374
- 问题：进程仍在但注册表为空，Stop 找不到进程，消息被静默丢弃，DB 状态不一致。
- 本地位置：`crates/aionui-ai-agent/src/task_manager.rs:414`（`kill_and_wait` 先删内存记录再 kill）；修复前 `manager/acp/agent.rs:1691`（`let _ = process.kill`）；`crates/aionui-app/src/router/state.rs:652-658`（Stop 只走内存 task map）；旧 JSON 注册表修复前无读取方
- 证据等级：事实（修复代码、调用链与测试已核对）；上游现象本地未复现；「消息永久 pending」为代码路径 + 后端只读结论
- 优先级：高
- 状态：fixed（单测验证，真机待验；AionCore `1558d9fc`）
- 修复：新增 `OrphanReaper`，idle scanner 每轮按 `active_conversation_ids` 对账旧 JSON 注册表，按 `start_time_ticks` 身份门控后 kill 孤儿、失败保留行重试；`kill` 失败重注册 task；ACP kill 失败记 error；消息超时「无 lead / lead 即卡住 slot」两分支补 warn。
- 测试：RED `failed_kill_keeps_the_task_registered_for_a_later_stop`（`task_manager.rs:1110`）、`orphan_with_matching_identity_is_a_kill_target`（`process_registry.rs:621`）；回归 4 条身份门控用例；agent lib 1052 / team lib 546 passed（Lead 实跑记录，本次回填未重跑）。
- 已知限制：真实 30 分钟僵尸未端到端复现；身份缺失/为 0 时只 prune 不 kill；未注册进程不在回收范围；supervisor 注册表与旧注册表关系按后端只读结论。
- 注：提交信息「Stop only knew the legacy registry」与代码不符，Stop 实际只读内存 task map（`state.rs:652-658`）；档案以代码为准。
- 详述：[bugs/BUG-061.md](./bugs/BUG-061.md)。

<a id="bug-062"></a>

### BUG-062 刷新用量仪表盘触发 ensure 风暴，TeamMcpRebuild 杀掉运行中回合（上游 #4352）

- 上游编号：#4352
- 问题：仪表盘刷新高频触发团队 ensure，reconcile 重建 MCP 时杀掉运行中回合。
- 本地位置：attach 重建 kill `crates/aionui-team/src/provisioning.rs:560-567`；失败清理 `crates/aionui-team/src/service.rs:1864-1898`（修复前无条件 kill）
- 证据等级：事实（kill 路径与修复代码已核对）；「仪表盘触发 ensure」**本地未证实**（renderer 中 ensure 调用点只有团队预热与 SendBox 预热，未发现仪表盘组件调用）；触发频率为推断
- 优先级：高
- 状态：fixed（单测验证，真机待验；AionCore `24594144`）
- 修复：`reserve_member_runtime_reconciliation` 跳过 `IAgentTask::status()==Running` 的成员；`attach_member_runtime_inner` 在 kill 前二次校验并结算 Ready；`cleanup_stale_member_runtime_task` 跳过活跃回合；显式 restart 走 `attach_member_runtime_restart` 保留原行为。
- 测试：RED `ensure_does_not_kill_a_member_whose_turn_is_running`、`concurrent_ensures_do_not_double_attach_or_kill_a_running_turn`；回归 `ensure_still_reconciles_a_ready_idle_member`、`restart_agent_runtime_forces_a_ready_member_through_the_attach_chain`；aionui-team lib 542 + 集成 274 passed（提交记录，本次回填未重跑）。
- 已知限制：脏 Running（后端崩溃未写 Finished）会阻塞该会话自动重建，需手动 restart。
- 详述：[bugs/BUG-062.md](./bugs/BUG-062.md)。

<a id="bug-063"></a>

### BUG-063 API 重试日志写入聊天历史，导致会话永久冻结（上游 #4259）

- 上游编号：#4259
- 问题：429/网络错误的重试日志被流式写入并持久化，历史膨胀后每轮请求锁死。
- 本地位置：AionCore 源码未找到 `Retrying (attempt` 字符串（事实）；疑在 aionrs/CLI 适配层
- 证据等级：推断（未复现）
- 优先级：高
- 状态：open
- 建议动作：重试状态只做临时 UI，禁止写入历史。

<a id="bug-064"></a>

### BUG-064 升级重装后 MCP/模型配置丢失（上游 #652）

- 上游编号：#652
- 问题：旧版本升级路径可能丢失 userData 中的 MCP/模型配置。
- 本地位置：未定位（安装器/升级路径未核对）
- 证据等级：推断（版本关系；未复现）
- 优先级：中
- 状态：open
- 当前状态（P5-288 审计）：C 类，缺一次真实升级复现 + 安装器/DB 迁移日志。
- 建议动作：复现一次升级，核对 userData/DB 迁移与保留。

<a id="bug-065"></a>

### BUG-065 会话内 client terminal 不带 AIONUI\_\*，$AIONUI_HELPER_BIN 为空（上游 #4267）

- 上游编号：#4267
- 问题：agent 进程有运行期环境变量，agent 代执行命令的终端进程没有，helper 路径空展开。
- 本地位置：`crates/aionui-ai-agent/src/terminal.rs:96,114-123,167-174`（继承 env）；`types.rs:113-130`（5 变量白名单）；接线 `protocol/acp.rs:190`、`manager/acp/agent.rs:282`；修复前 spawn 只写 `params.env`
- 证据等级：事实（修复代码、接线与测试已核对）；真实 `aioncore config` 本地未复现
- 优先级：中
- 状态：fixed（单测验证，真机待验；AionCore `f805debf`）
- 修复：`TerminalRegistry` 保存 `inherited_env`，`create` 先注入继承值再写 `params.env`（显式 env 优先）；`conversation_runtime_env` 只保留 5 个 `AIONUI_*` 并过滤 provider 密钥。
- 测试：`terminal_inherits_the_conversation_runtime_env`（`terminal.rs:570`）、`terminal_create_env_overrides_the_inherited_runtime_env`（`:589`）、`conversation_runtime_env_filters_out_provider_secrets`（`types.rs:527`）；`aionui-ai-agent --lib` 1055 passed（Lead 实跑，本次回填未重跑）。
- 已知限制：只覆盖 ACP client-hosted terminal；custom-agent probe 显式空 env；AionPro 下 RUNTIME_TOKEN 终端可用性未验证；新增运行期变量需同步白名单。
- 详述：[bugs/BUG-065.md](./bugs/BUG-065.md)。

<a id="bug-066"></a>

### BUG-066 Antigravity 把整段 prompt 作为 argv，超 32767 字符 spawn 失败（上游 #4294）

- 上游编号：#4294
- 问题：Windows 命令行长度上限导致 `os error 206`；agy 支持 stdin（上游说明，本地未验证）。
- 本地位置：`crates/aionui-session/src/backend/antigravity/argv.rs:12,16-31,100-110,177-192`；`conn.rs:700-707`
- 证据等级：事实（修复代码与测试已核对；625 passed，真机未验）
- 优先级：中
- 状态：fixed（单测验证，真机待验；AionCore `7faa11b1`）
- 修复：`ARGV_LENGTH_LIMIT=30000` + `ArgvTooLong`，spawn 前 `ensure_argv_fits` 预检并映射 `BackendError::Transport`，错误文本以 `agy prompt is too long for a single command line:` 开头；不截断。
- 复发判据：超长 prompt 仍以系统 spawn 错误（`spawn agy:` / `os error 206`）失败而非 `agy prompt is too long...`；agy stdin 方案未实现。

<a id="bug-067"></a>

### BUG-067 团队会话 MCP auto 默认不注入；工具调用 2-3ms 秒败（上游 #4307）

- 上游编号：#4307
- 问题：auto 模式助手在团队会话只注入团队 MCP，用户 MCP 未带上；stdio 工具秒败。
- 本地位置：`crates/aionui-conversation/src/service.rs:6202-6216`（HEAD `53d17885`，`resolve_effective_assistant_mcp_ids`）；普通会话首次绑定调用点 `service.rs:1796`；团队 attach 调用点 `service.rs:5736`（adapter `team_conversation_adapters.rs:655-676`）
- 证据等级：事实（修复代码与测试已核对）；「2–3ms 秒败」现场未复现
- 优先级：中
- 状态：fixed（单测验证，团队端到端未复验；AionCore `53d17885`）
- 修复（P5-303，`53d17885`）：`auto` 模式在没有偏好行（`last_mcp_ids` 为 `None`）时回退到助手的 `default_mcp_ids`；显式空偏好 `Some("[]")` 仍解析为空集（表示「一个都不要」）；`fixed` 始终使用 `default_mcp_ids`。普通会话首绑与团队 provision 共用同一函数，原先普通路径手写分支已删除（`service.rs:1789-1797`）。
- 测试：新增 `auto_without_a_preference_falls_back_to_the_default_mcp_ids`、`auto_with_a_preference_keeps_the_user_choice`、`auto_with_an_explicitly_empty_preference_stays_empty`、`fixed_mode_still_ignores_a_stale_preference`（`service.rs:6583-6605`）；conversation 12 passed、clippy/fmt exit 0（Lead 实跑，本次回填未重跑）。
- 复发判据：新建团队成员在 auto 模式下 `mcp_server_ids` 为空；或 `auto_without_a_preference_falls_back_to_the_default_mcp_ids` 失效。
- 当前状态（P5-302 只读核对，供追溯）：修复前 `auto` 的首次绑定解析在无偏好行时返回空 `Vec`，未回退 `default_mcp_ids`；`fixed` 才使用定义里的默认值。内置 MCP 仅当其 id 在 `selected_ids` 中才注入（`service.rs:5763-5782`），唯一过滤是团队 MCP 自身（`:6209-6211`）。TeamSession MCP 在 attach 前启动，`team_mcp_stdio_config` 在 warmup 前写入（`provisioning.rs:556,668-711`），未发现代码层 stdio 启动竞态；秒败更像成员侧 stdio 子进程拉起失败。
- 需补真机证据：成员会话 `extra` 中的 MCP 字段、失败时 MCP stdio 子进程 stderr、`aionui_team::mcp` 初始化/transport 日志、原始工具调用错误。
- 建议动作：回归「新建团队 + auto 助手」应带上 `default_mcp_ids`；再复现 2–3ms 秒败取上述日志。

<a id="bug-068"></a>

### BUG-068 Windows 自带 npm 11.6.1 残缺，所有 npx agent 启动失败（上游 #4310）

- 上游编号：#4310
- 问题：安装包内 npm 缺文件，npx 拉起的 agent 首条消息即 MODULE_NOT_FOUND。
- 本地位置：未定位（打包 managed node 产物未核对）
- 证据等级：推断（fork 自建包是否复用同一产物未验证）
- 优先级：中
- 状态：open
- 当前状态（P5-288 审计）：C 类，缺打包 npm 文件数与 `npx --version` 冒烟证据。
- 建议动作：打包后校验 npm 文件数与 `npx --version` 冒烟。

<a id="bug-069"></a>

### BUG-069 最终回复不显示，仅显示 Cache full miss: TtlExpiry（上游 #4314）

- 上游编号：#4314
- 问题：长回复间歇性缺失，界面只显示 cache 提示。
- 本地位置：AionCore 源码无该字符串（事实）；来自 aionrs；v0.2.16 是否已修未验证
- 证据等级：事实（字符串不在 AionCore）+ 推断（aionrs 侧根因）
- 优先级：中
- 状态：open
- 当前状态（P5-288 审计）：C 类，在 aionrs/CLI 侧；缺 aionrs 版本与现场日志（AionCore/AionUi grep `Cache full miss` 0 命中）。
- 建议动作：在 aionrs 侧定位 TTL/cache 事件与最终文本投放。

<a id="bug-070"></a>

### BUG-070 Windows 团队模式 Allow Always 对 team_read_messages 反复弹窗（上游 #4316）

- 上游编号：#4316
- 问题：Allow Always 对 MCP 工具不生效，等待期间界面像卡死。
- 本地位置：未定位（allow-always 持久化键是否含 MCP 工具与会话维度未核对）
- 证据等级：推断（未复现）
- 优先级：中
- 状态：open
- 当前状态（P5-288 审计）：C 类，记忆键在 CLI 侧；缺真机复现。
- 建议动作：复现并检查 allow-always 记忆键覆盖范围。

<a id="bug-071"></a>

### BUG-071 Antigravity 队友有输出但投递 Leader 三次失败后被挂起（上游 #4322）

- 上游编号：#4322
- 问题：有可见输出与成功工具调用，但团队消息投递重试三次后成员被挂起。
- 本地位置：未定位（与 BUG-048 投递确认链路部分重叠）
- 证据等级：推断（未复现）
- 优先级：中
- 状态：open
- 当前状态（P5-288 审计）：C 类，缺成员挂起时的投递日志。
- 建议动作：查投递确认与重试状态机，统一可见输出/工具/投递状态。

<a id="bug-072"></a>

### BUG-072 Codex 子智能体完成被当父回合结束，Team 面板持续运行（上游 #4338）

- 上游编号：#4338
- 问题：子 rollout 的完成事件被当作父回合 Finish，父线程后续事件无归属。
- 本地位置：`crates/aionui-session/src/backend/codex_conn.rs:1776-1793`（终态归属过滤）、`:1639`（`foreign_thread_terminal` 兜底缓存）、`:2206-2215`（EOF 降级发出）
- 证据等级：事实（修复代码与 3 条回归测试已核对；AionCore `9c9bb837` 在 HEAD）；提交说明原文注明「no local CLI sample proves child threads emit terminals on the shared connection」，即子线程发终态由上游报告与连接绑定语义推出，未本地抓包
- 优先级：中
- 状态：fixed（单测验证，真机待验；AionCore `9c9bb837`）
- 根因：reader 的终态标志是连接级，收到任意 `turn/completed` / `thread/status/changed` 都直接结束当前回合，从不比对 `params.threadId` 与绑定线程；子智能体（子线程）终态因此提前关闭父回合，父线程后续事件失去归属，Team 面板持续显示运行。
- 修复：threadId 与绑定线程不一致的终态被扣留，不关闭父回合（debug 日志 `codex: ignored a terminal from a non-bound thread`，`codex_conn.rs:1793`）；首个外来终态缓存为 EOF 兜底，绑定回合始终不结束时在 EOF 以 warn `codex: bound turn never reported a terminal; degrading to the foreign-thread terminal at EOF` 发出，避免 FSM 永久 Running（`:1779-1787,2200-2215`）；绑定前到达的终态接受为不可归属；新回合 `turn/started` 清掉旧兜底（`:1750`）。回归测试：`child_thread_turn_completed_does_not_close_the_bound_turn`、`a_foreign_terminal_is_degraded_at_eof_when_the_bound_turn_never_ends`、`a_terminal_before_any_thread_binding_is_accepted`（`:5909,5934,5952`）。
- 复发判据：子智能体失败后父回合被提前 Finish（Team 面板提前停或父结果只剩子报错）；日志出现子线程终态却无 `codex: ignored a terminal from a non-bound thread`（debug 级，需开 debug）；或绑定回合未结束而回合已终态。真机需抓 Codex 团队会话的 `turn/completed`/`thread/status/changed` 帧与回合终态时间线。
- 关联：上游 #4338；BUG-076（ACP turn claim 提前释放）、BUG-088（UI idle 残留）；AionCore `9c9bb837`（2026-12-12，`codex_conn.rs` +102）。

<a id="bug-073"></a>

### BUG-073 Windows 重启后模型/CSS/历史消失；主库完好但 WAL 视图不一致（上游 #4339）

- 上游编号：#4339
- 问题：主库完好但 WAL 视图逻辑不一致，用户数据看似丢失。
- 本地位置：`crates/aionui-db/src/database.rs:277`（仅配 WAL）、`:315`（启动自检调用）、`:477`（`run_startup_check`）、`:519-545`（checkpoint）、`:558-605`（损坏备份）
- 证据等级：事实（修复代码与测试已核对；768 passed，真实损坏未复现）
- 优先级：中
- 状态：fixed（单测验证，真机待验；AionCore `8eca7738`）
- 修复：启动 `quick_check`→失败升级 `integrity_check`、`wal_checkpoint(TRUNCATE)`；损坏时把 `.db/-wal/-shm` 复制到 `*.startup-backup-<ms>` 并拒绝在未校验库上运行；`AIONUI_DB_STARTUP_CHECK=0/false/no/off` 可关闭，默认开。
- 复发判据：重启后数据再丢失且启动日志无 `Database WAL checkpointed at startup` / `...checkpoint was busy at startup...`（均带 `wal_bytes_before/after`）；损坏时无 `Database startup self-check failed; refusing to continue...` 日志或 `*.startup-backup-<ms>` 目录。

<a id="bug-074"></a>

### BUG-074 Qoder/ACP 多成员团队 TEAM_RUNTIME_NOT_READY、排队失败（上游 #4343）

- 上游编号：#4343
- 问题：团队级 Ready 但成员 runtime 未就绪，首字延迟长、排队失败。
- 本地位置：`crates/aionui-team/src/routes.rs:61-67`（`TEAM_RUNTIME_NOT_READY` 唯一映射）；`crates/aionui-team/src/service.rs:2789-2802`（成员快照 Absent/Failed/SessionStopped 即返回）、`:2784-2788`（Attaching → `TEAM_MEMBER_RUNTIME_STARTING`）、`:2762-2765,2804+`（`allow_queued` 跳过闸门走 ensure+attach）
- 证据等级：事实（代码已核对；未真机复现）
- 优先级：中
- 状态：open
- 当前状态（P5-299 只读核对）：代码层未见「团队级 Ready 但成员级永不就绪」的确定缺陷。非排队发送要求目标成员 `MemberRuntimeSnapshot::Ready`；排队路径不查该闸门，而是 ensure + attach。attach 失败走另一错误码 `TEAM_MEMBER_RUNTIME_FAILED`，带脱敏 `reason`（`routes.rs:68-83`、`service.rs:2854-2859`）。团队 crate 几乎没有 attach/ready 的 tracing（`rg "tracing::" crates/aionui-team/src` 29 处，无 attach/ready 关键字，事实），现场无法从日志区分 snapshot 状态。
- 需补真机证据：① 409 响应体（`error_code` 与 `details.conversation_id`，或 `TEAM_MEMBER_RUNTIME_FAILED.reason`）；② 成员 runtime snapshot 与触发路径（send / queued / retry）；③ Qoder/ACP CLI stderr 与 attach 失败分类（`member_runtime.rs`）；④ 客户端重试次数与间隔。
- 建议动作：复现时先取上述四项；若确为排队失败，再评估 queued 重试上限与可见错误。

<a id="bug-075"></a>

### BUG-075 网格视图不显示成员权限请求，运行卡住（上游 #4357）

- 上游编号：#4357
- 问题：成员列只显示 `!!`，无权限卡，运行阻塞到用户切单列。
- 本地位置：`packages/desktop/src/renderer/pages/conversation/Messages/usePendingConfirmationsRecovery.ts`（mount 时拉 list、只监听 remove）；`packages/desktop/src/renderer/pages/team/components/TeamTabs.tsx`（`‼️` 角标）；`packages/desktop/src/renderer/pages/team/TeamPage.tsx`（视图切换）
- 根因：并行视图所有成员列一次挂载且不再重挂载，单聊切换才触发恢复 hook 重新拉 `confirmation.list`；新确认只出现在 live `message.stream` 帧里，没有二次回填。
- 证据等级：事实（代码路径与新增单测）；本机未复现 live 帧缺失，真机 WS 未抓
- 优先级：中
- 状态：fixed（单测验证，真机待验；`d154cc1d6`）
- 修复：A）`usePendingConfirmationsRecovery` 订阅 `ipcBridge.conversation.responseStream`，同会话的 `permission/acp_permission/ask` 帧触发重拉 `confirmation.list`，`hasPermissionMessageForCallId` 按 call_id 去重回填；B）TeamTabs 的 `‼️` 角标改为可点击（`team-tab-pending-<slot>`，Enter/Space 可用），`TeamPage` 处理点击时 `switchTab` + `setViewMode('single')`。新增 i18n `team.pendingPermissionJump`。
- 测试：RED `pendingConfirmationsRecoveryStream.dom.test.ts` 4 条（帧触发重拉/过滤异会话/去重/空列表不追加）+ `TeamTabs.dom.test.tsx` 角标 2 条，修复前 5 failed；修复后相关 30 passed（含 TeamPage 回归）。
- 已知限制：A 依赖 live 权限帧能到达该列；真机需确认并行列 `message.stream` 收到 `acp_permission`。若帧本身未到前端，本修复不会触发（未用轮询掩盖）。
- 复发判据：并行视图出现新 pending 确认 ≥2s 后该列仍无权限卡且 `confirmation.list` 非空；或点击 `‼️` 后未进入该成员单聊；真机日志需查该列是否收到 `message.stream` 的 `acp_permission`。
- 建议动作：真机在并行视图触发一次需要审批的工具调用，确认卡片 2s 内出现、角标点击切单聊。

<a id="bug-076"></a>

### BUG-076 ACP turn 在 agent 未 idle 时提前释放，后续 empty_response（上游 #4399）

- 上游编号：#4399
- 问题：prompt 返回 Finish 即释放 turn claim，后台事件无 turn 可挂，空回合循环。
- 本地位置：`crates/aionui-conversation/src/turn_orchestrator.rs:689`（修复前 release 只看 Finish）；`crates/aionui-ai-agent/src/agent_task.rs:64-67`（`live_background_tasks` 默认 0）；`session_agent.rs:2004`（direct-Session 覆写）；`manager/acp/agent.rs:1449`（ACP 实现未覆写）
- 证据等级：事实（修复代码、调用链与测试已核对）；6–23ms 现场本地未复现
- 优先级：中
- 状态：fixed（direct-Session 路径；单测验证，真机待验；AionCore `dac6543f`）
- 修复：release 前 `wait_for_background_drain`（100ms 轮询、30s 上限、超时 warn 降级、开始等待 info、无后台立即返回），等待后仍走原 `release_for_turn` / `complete_released_turn`。
- 测试：RED `background_drain_holds_the_claim_until_the_background_finishes`、`background_drain_times_out_instead_of_hanging_forever`；基线 `background_drain_returns_immediately_without_live_tasks`；`aionui-conversation --lib` 508 passed（Lead 实跑，本次回填未重跑）。
- 已知限制：legacy ACP/aionrs 未覆写后台计数（恒 0）→ 本修复对其 no-op；30s 超时后仍降级释放；6–23ms 空回合真机未复现。
- 复发判据：Finish 后 6–23ms 空回合/`empty_response`；direct-Session 有后台时应出现 `turn claim held: live background tasks outlive the prompt's Finish`（info），超时出现 `...released with live background tasks after the bounded wait (degraded)`（warn）；ACP 侧空回合日志 `ACP send_message completed without visible output`。
- 注：上游称「ACP」；本修复对 legacy ACP 是 no-op（无后台计数），实际保护 direct-CLI Session 后端。若现象确实发生在 ACP，需先在 `AcpAgentManager` 补后台计数。
- 详述：[bugs/BUG-076.md](./bugs/BUG-076.md)。

<a id="bug-077"></a>

### BUG-077 自定义 provider 显式 Vision=Enabled 但图片未发给模型（上游 #4315）

- 上游编号：#4315
- 问题：能力校验显示 Enabled，但请求未携带 image parts。
- 本地位置：未定位（image_input 能力解析链未核对）
- 证据等级：推断（未复现）
- 优先级：低
- 状态：open
- 当前状态（P5-291 审计）：链路已核实正确，非本仓缺陷。前端 `model_settings[model].image_input`（`modelCapabilities.ts:75-96`）→ DB → `factory/aionrs.rs:145,496-517` → `:155` compat_overrides → `manager/aionrs/agent.rs:149-156` 显式值短路 catalog，`:162` 日志 `image_input_source=provider_settings`；aionrs 从不内联发图（`manager/aionrs/content.rs:6-28` 只发文本 + `[Attached files]` 路径），Enabled 的效应是 ViewImage 工具可用。剩余嫌疑：模型未调 ViewImage，或 `use_model` 键与前端保存键不一致（未验证）。需现场 `image_input_source=provider_settings` 日志与模型工具调用记录；未真机复现。
- 建议动作：核对 capability override 是否传到 image_input resolver。

<a id="bug-078"></a>

### BUG-078 Windows Antigravity hooks.json 转义错误，被迫用 YOLO（上游 #4317）

- 上游编号：#4317
- 问题：Windows 下 hooks.json 命令转义失败导致工具调用 exit 1。
- 本地位置：`crates/aionui-ai-agent/src/antigravity_hook.rs:101-110`（`serde_json::to_string_pretty` + 命令加引号）、`:122-143`（`normalize_command_path` 剥离 `\\?\` 前缀）；Windows 真机执行未验证
- 证据等级：事实（生成逻辑与新增测试已核对）；真机未验
- 优先级：低
- 状态：open（补测已补，Windows 真机待验）
- 当前状态（P5-294/P5-301）：生成层未发现确定性转义缺陷。**测试缺口已于 `109d882e` 补齐**：新增 4 条 round-trip 测试——Windows 盘符含空格（`C:\Program Files\...`）、中文安装路径、verbatim 盘符、verbatim UNC；同时在格式化边界剥离 `\\?\`/`\\?\UNC\` 前缀（设备路径保留），因为 cmd.exe 不能启动带 verbatim 前缀的程序路径（`antigravity_hook.rs:122-143`）。测试只证明生成的 JSON 与命令行符合预期，不等于 agy 在 Windows 真机执行成功。
- 复发判据：hooks.json 生成出现 `\\?\` 前缀；或 Windows 空格路径下 hook 不启动（agy 工具调用仍 exit 1 且 hook 路径与实际安装路径不一致）。
- 需补真机证据：实际 hooks.json 原文、agy 版本、hook 进程 stderr。
- 建议动作：Windows 真机用含空格/中文安装路径跑一次 Antigravity 工具调用，确认 hook 执行。

<a id="bug-079"></a>

### BUG-079 Pi 用 scoop shim 安装后被判定不可用（上游 #4329）

- 上游编号：#4329
- 问题：`where pi` 正常但探测显示 Unavailable。
- 本地位置：未定位（agent 探测的 PATH/shim 解析未核对）
- 证据等级：推断（未复现）
- 优先级：低
- 状态：open
- 当前状态（P5-288 审计）：C 类，`shell_env.rs:214-218` 已有 scoop shims，`spawn.rs` 支持 `.ps1`；缺 Pi+scoop 探测日志。
- 建议动作：探测识别 scoop shim/包装器，或允许用户手选路径。

<a id="bug-080"></a>

### BUG-080 aionui-browser CDP bridge 先回 setAutoAttach 再发 attachedToTarget，MCP 看到 0 页（上游 #4344）

- 上游编号：#4344
- 问题：CDP 回包顺序与 Chromium 不一致，chrome-devtools-mcp 首次 pages 快照为空（"No page selected"）。
- 本地位置：`packages/desktop/src/process/resources/builtinMcp/cdpTargetProtocol.ts:215`（`emitBeforeReply: true`，仅浏览器级 setAutoAttach）、`:299-352`（`buildOutboundFrames`，帧顺序 + announce-once）、`cdpBridge.ts:221-228`（纯序列化）
- 证据等级：事实（源码依据已逐处核对；单测实跑）；「先 reply 后 emit 导致 0 页」的真机复现未做
- 优先级：低
- 状态：fixed（单测验证，真机待验；AionUi `9686aab7b`）
- 依据：
  - Chromium `content/browser/devtools/protocol/target_handler.cc`：`SetAutoAttachInternal` 把 `sendSuccess` 交给 `AddClient`；`AutoAttach()` → `Session::Attach()` 同步执行 `frontend_->AttachedToTarget(...)`（`:573`），成功回调在其后，故真实 Chrome 先发事件后回包。
  - puppeteer 24.36.1（chrome-devtools-mcp 0.16.0 内置）`cdp/TargetManager.js#initialize()`：`await send('Target.setAutoAttach')` 后立即置 `#initialAttachDone` 并 resolve `#initializeDeferred`；`browser.pages()` 读 `#attachedTargetsByTargetId`，只由 attachedToTarget 填充。
  - chrome-devtools-mcp 0.16.0 `build/src/McpContext.js`：`from()` → `#init()` 立刻 `createPagesSnapshot()` → `browser.pages()`。
- 修复：`CdpDecision` 增加 `emitBeforeReply`（缺省 reply 先行），浏览器级 setAutoAttach 置 true；帧顺序与「同一 sessionId 只宣布一次」移入纯函数 `buildOutboundFrames`，`cdpBridge` 只按帧序列化。`setDiscoverTargets` / `attachToTarget` 仍 reply 先行。
- 测试：`tests/unit/cdpBridgeSessionRouting.test.ts` 新增 4 条（setAutoAttach emit→reply、其他命令 reply→event、announce-once 仍成立、新连接重新宣布）；RED 4 failed，GREEN 2 文件 38 passed。`tsc --noEmit` 与受影响文件 oxlint/oxfmt 通过（本次实跑）。
- 剩余风险：未用真实 puppeteer 连本地 bridge 复现「修复前 0 页 / 修复后 1 页」；上游报告称用代理延迟回包验证通过，本仓未独立复验。

<a id="bug-081"></a>

### BUG-081 ACP session/load 把全部历史以当前时间重复入库并刷屏（上游 #4383）

- 上游编号：#4383
- 问题：进程重启后 session/load 回放被当成新消息重复写库与追加 UI。
- 本地位置：旧 ACP 路径 `crates/aionui-ai-agent/src/protocol/acp.rs:309`（`load_session` 持 `ReplaySuppressionGuard`）、`:589-605`（flag 置位/清除）、`:680-693`（flag 期间仍送 `notification_tx`，跳过 `handle_session_notification`）；直连 Session 路径 `crates/aionui-session/src/backend/acp_conn.rs:785-799`（Resume 分支设 `pending_resume_sid`）、`:1072-1090`（`session/update` 回放仍 `map_update`，不 `emit`）、`:1363-1368`（load 响应 `take` sid 关闭窗口）
- 证据等级：事实（代码已逐处核对；测试结果见下，为后端实跑记录，本次回填未重跑）；重复入库/刷屏现象本地未复现
- 优先级：低
- 状态：verified-clean（本地已静默，无代码改动）
- 核对结论：上游报告未核对静默恢复；本次核对确认两条 ACP 路径在 load 回放期间都只保留元数据副作用、不向 UI 发事件——旧 ACP 路径保留 `notification_tx`（`available_commands_update` 等元数据）并跳过 `handle_session_notification`；直连 Session 路径保留 `map_update` 的 `discovered` 副作用并跳过 `emit`。
- 测试记录：`session_load_replay_is_suppressed_from_ui_but_metadata_survives`（`crates/aionui-session/src/backend/acp_conn.rs:4052`）1 passed；`ReplaySuppressionGuard` 3 条（`crates/aionui-ai-agent/src/protocol/acp.rs:1295-1335`：置位/清除、panic unwind 清除、future 生命周期作用域）passed。后端实跑，本次回填未重跑。
- 剩余风险：CLI 若在 load 响应之后才发回放帧会漏；属未验证的 CLI 行为，按规则不猜测。另：回放事件被抑制后，消费端（UI 渲染 / DB 落库）不会收到这些事件，故「重复入库」的上游来源被阻断——此为代码路径推断，真机未复现。
- 建议动作：无需修复；真机复测时确认 warmup/重启后历史不重复、slash 命令等元数据仍可用。

<a id="bug-082"></a>

### BUG-082 团队内切模型后下一轮仍用旧模型（上游 #4392）

- 上游编号：#4392
- 问题：UI/DB 显示已切模型，下一轮 agy spawn 仍用旧模型。
- 本地位置：`crates/aionui-session/src/backend/antigravity/conn.rs:156`（advertise `set_model: true`）、修复前 `:982-986`（SetModel 空操作）、`:674`（spawn 用 `effective_model()`）、`:635-666`；对话层 `crates/aionui-ai-agent/src/session_agent.rs:1836,1859-1877`（乐观 override + 回读判 Observed）
- 证据等级：事实（代码已逐处核对；测试结果见下）；真机未复现
- 优先级：低
- 状态：fixed（单测验证，真机待验；AionCore `9a7b5f0e`）
- 修复：新增 live `model_override`（`:317-325`）；`effective_model()` 优先 override（`:635-645`）；`SetModel` 写入并 emit `ConfigChanged{model}`（`:997-1020`）；`capabilities().current_model` 改用 `effective_model()`（`:1048`）。只改 agy，claude/codex 不变。
- 测试：`set_model_applies_to_the_next_turn_spawn`（`:2091`）、`set_model_does_not_mutate_the_build_time_seed`（`:2124`）；`aionui-session --lib` 617 passed（Lead 实跑，本次回填未重跑）。
- 复发判据：切模型后下一回合 agy argv 的 `--model` 仍是旧值；或 debug 日志 `session-pump: backend event` 无 `event=ConfigChanged`（生产 info 级不可见）。
- 已知限制：单测未直接断言真实 argv；切到 agy 未上报的模型会 warn 并回退默认；只改 agy，其它 backend 未审计。
- 详述：[bugs/BUG-082.md](./bugs/BUG-082.md)。

<a id="bug-083"></a>

### BUG-083 steer 已在本回合消费仍挡住 60% 压缩咨询（user_input_during_turn 语义偏差）

**现象（P5-238 诊断，事实）**

- 团队 teammate 会话 8bc0fec8（claude，占用 73.8%）从未触发压缩咨询；同日团队 Lead 176417eb 与另一 teammate 811124ce 均触发过。
- 8bc0fec8 日志中 6/6 回合都有 `claude dispatch(Steer): mid-turn user frame written to stdin`；steer `c5a8e8ff…` 06:03:21 Queued → 06:03:33 Started → 06:07:37 Completed，紧邻该回合 terminal 06:07:37.545，即 steer 已在同回合内消费。

**根因（代码事实）**

- `deliver_midturn` 在 dispatch 前无条件置 `user_input_during_turn=true`（`crates/aionui-ai-agent/src/session_agent.rs:1246-1250`）；团队 steer 路径为 `team_conversation_adapters.rs:159-170` → `service.rs:3980-4012` → `deliver_midturn`。
- 回合 terminal 时 `maybe_consult_on_terminal` 把该标志 `swap(false)` 当作 `user_queued`（`session_agent.rs:344-352`），`should_consult` 对 `user_queued` 直接 false（`compact_policy.rs:131-133`），且无日志。
- 语义偏差：标志表示「本回合出现过 steer」，而 `user_queued` 应为「仍有未开始/未消费的下一轮消息」。

**复现条件**

- claude 后端、团队 teammate 会话；Lead 每回合内发送 steer；回合结束时占用 ≥60%。
- percent 可用（P5-238：seed 33/49/55/57%，DB 73.8%）；无 consult/compact 派发，排除 in-flight；团队路径与 backend/role 跳过已排除（176417eb/811124ce 均可咨询）。

**状态**

fixed（单测验证，真机待验）。修复提交 AionCore `6b5260d7`：`note_message_lifecycle` 按 `Queued` 加入、`Started/Completed/Cancelled` 移除 pending；`maybe_consult_on_terminal` 改用 `pending_user_msg_count()`；`compact_policy.rs` 增加 skip 原因日志。GREEN `cargo test -p aionui-ai-agent --lib` 1044 passed，clippy/fmt 通过；真机复验待安排。详见 [BUGFIXES](../BUGFIXES.md) 与 `docs/fork/bugs/BUG-083.md`。

**关联**

REQ-023（压缩咨询）、BUG-041（咨询 epoch 绑定）、BUG-046（steer 入队时机）。

<a id="bug-084"></a>

### BUG-084 聊天内点击 Markdown 相对链接弹出空白 AionUi 窗口

**现象（用户实测，2026-12-12）**

- 在 AionUi 聊天中打开 `docs/fork/FEATURES.md` 的渲染内容，点击「详细说明」列里的 `./features/compaction-consult.md`、`websearch.md`，或正文里的 `AGENTS.md` 链接；
- 结果：弹出新的 AionUi 窗口，白屏，只有标题栏与 Edit / View / Help 菜单，无内容；
- 既不进行应用内预览，也不调用系统默认程序。

**复现步骤**

1. 在聊天里打开 `D:\AionUi\AionUi\docs\fork\FEATURES.md`（Markdown 渲染态）；
2. 点击任意相对路径链接（如 `./features/websearch.md`）；
3. 观察：新建 AionUi 窗口白屏。

**期望行为**

- 本地 Markdown/文件链接应在应用内预览，或交给系统默认程序打开；相对路径按**当前文档所在目录**解析（`docs/fork/`）。

**根因（代码事实，P5-245）**

- 预览渲染 `MarkdownViewer.tsx` 的 `a()` 原先只调用 `resolveLocalFileLinkReference(rawHref)`；而 `markdownUtils.ts` 的 `normalizeLocalFileHrefToPath` 只接受 `file:`、盘符绝对路径与少数 POSIX 根，`./features/x.md`、`AGENTS.md`、`../x.md` 等纯相对路径一律返回 null。
- 于是相对链接落入 `MarkdownViewer.tsx` 的兜底 `<a target="_blank">`。全仓 grep 无 `setWindowOpenHandler` / `will-navigate` 拦截，Electron 默认按渲染层基址（`file:///.../out/renderer/`）为新 URL 创建 BrowserWindow；该 URL 不存在 → 白屏窗口，只剩默认 Edit/View/Help 菜单。
- 不是 `shell.openExternal` 把 file:// 交给系统导致：预览面板这支根本没有 onClick，链接直接由 Electron 的 window-open 默认路径接管。

**修复（`5edbd7837` + `362e663f3`）**

- `markdownUtils.ts` 新增 `classifyMarkdownLink(rawHref, baseDir)`：锚点 / 外部（http/https/mailto/其他 scheme）/ 本地 / 未解析相对路径四类；新增 `resolveRelativeLocalHref` 按文档目录解析 `./`、`../` 与裸文件名（规范化路径段）。
- `MarkdownViewer.tsx` 预览：本地 → `LocalFileLink`（应用内预览；文件缺失时打开 missingFile 预览页，属明确提示）；无 baseDir 的相对链接 → `preventDefault` + `Message.warning`（新增 i18n `preview.relativeLinkUnresolved`），不再 `target=_blank`。
- 聊天 `Markdown/index.tsx`：相对路径以会话 workspace 为基准解析，同样走 `LocalFileLink`；未解析同样明确提示。
- http/https/mailto/`#anchor` 行为不变。

**裸文件名扩展（`362e663f3`）**

- 用户追加实测：`FEATURES.md`、`BUGFIXES.md` 这类裸文件名在正文中只是普通文本，既不能点也不能右键定位。
- 新增 remark 插件 `bareDocFileRemark.ts`：仅在正文文本节点识别已知文档扩展名（md/markdown/mdx/txt/rst/adoc/pdf/doc/docx/odt/rtf），跳过代码、已有链接、URL 与邮箱；生成带 `aionui-bare-file` 标记的相对链接。
- 新增 `BareDocFileLink`：按文档目录（预览）或 workspace + 兄弟仓库根（聊天）逐个探测存在性；存在 → 正常 `LocalFileLink`（可点、可右键）；不存在 → 保持纯文本，不出现下划线。
- `LocalFileLink` 新增可选右键菜单「在资源管理器中显示」，相对路径与裸文件名在两处渲染面都可用；复用 `revealPathInFolder`。

**验证（单测）**

- 新增 `tests/unit/renderer/markdownLinkTarget.test.ts`：http/https/mailto/协议相对 → external；`#x` → anchor；`./`、`../`、裸文件名 → local（按 baseDir 解析）；绝对路径 → local；无 baseDir → unresolved-relative。
- `tests/unit/previews/MarkdownViewer.dom.test.tsx` 新增：相对 `.md` 链接不再渲染为 link，点击走预览并以文档目录解析路径；无 file_path 时不带 target 且给出 warning。
- `tests/unit/renderer/markdownInlinePath.dom.test.tsx` 新增：聊天内相对链接按 workspace 解析并触发 onLocalFileLink。
- `tests/unit/renderer/bareDocFileRemark.test.ts`（新增）：文档扩展名转换、无扩展名词、URL/邮箱/已有链接/inline code 不改写。
- `MarkdownViewer.dom.test.tsx` / `markdownInlinePath.dom.test.tsx`：裸文件名存在时可点击并走预览、缺失时保持纯文本；右键「Show in folder」触发 reveal。
- 结果：链路相关 28 files / 292 passed；`bun x tsc --noEmit` exit 0。

**复发判据**

- 任意 Markdown 渲染面点击相对文件链接出现新 AionUi 窗口/白屏；
- 或 `classifyMarkdownLink` 对无 baseDir 的相对路径返回 `local`/`external` 而非 `unresolved-relative`；
- 组件测试中相对链接重新出现 `target="_blank"`。

**状态**

fixed（单测验证，真机待验）。

**关联**

REQ-012 / REQ-017 / REQ-031（路径交互系列）；上游无对应 issue。

<a id="bug-085"></a>

### BUG-085 清空 teammate 上下文后 usage 仍被旧值 seed

**现象（用户实测，2026-12-12 14:49）**

- 对后端工程师会话 8bc0fec8 执行 `team_clear_agent_context`，返回 `reset completed`；
- 后端会话确实重建：DB `acp_session.session_id` 从 `e81078d1-7640-4dd0-a7f0-b75a54b4f45d` 变为 `6e19a8a5-e623-44d7-99ec-7f2516dcb7d8`；
- 但清空后 `acp_session.session_config.runtime.context_usage = {used:777783,size:1000000}`（77.8%），UI 仍显示 70%+，用户误以为没清成功。

**复现步骤**

1. 选一个高占用（≥70%）的 teammate 会话；
2. 执行「清空上下文」（team_clear_agent_context / 团队成员上下文重置）；
3. 观察会话重建（session_id 变化）后输入框旁的占用百分比仍为旧值。

**根因（证据链，事实）**

- 重置链路：`team member context reset requested` → `Killing agent task (reason=TeamContextReset)` → `team member context reset anchor cleared` → `team member runtime attach started`（日志 06:49:32）。
- 新任务启动后 `seed_usage_from_persisted`（`crates/aionui-ai-agent/src/session_agent.rs:1134-1161`）从持久化 `runtime.context_usage` 读取 `used/size` 并 `record_usage`；日志 `2026-12-12T06:49:34.767979Z compact: seeded context usage from persisted runtime state percent=Some(78)`。
- 即：清空流程没有清除 `session_config.runtime.context_usage`，seed 逻辑也没有「这是刚重建/清空的会话」判断，旧占用被原样灌回。
- 未验证的替代解释：是否还有其他 UI 缓存来源（前端 extra 快照）也在显示旧值；当前证据链只覆盖后端 seed 这一条。

**影响面**

- 所有执行过上下文清空的 teammate 会话；用户会误判清空失败，进而重复操作或误以为压缩失效。

**修复建议（待实现，未排期）**

1. 清空流程（TeamContextReset）同时清除持久化 `session_config.runtime.context_usage`（以及 `last_token_usage`/`last_context_limit` 一类派生快照）；
2. 或 seed 时判断会话刚重建（例如重置代次/时间戳），跳过旧快照，等第一轮 `UsageDelta` 再建立读数；
3. 前端在清空后清掉本地 usage 缓存，避免旧帧残留。

**状态**

fixed（单测验证，真机待验）。修复提交 AionCore `3e42f455`「fix(compact): drop persisted context usage with the resume anchor」：`clear_session_id_for_user` 在同一条 UPDATE 里 `json_remove(session_config, '$.runtime.context_usage')`（带 `json_valid` 守卫），锚点与快照原子同删，mode/model 选择保留。RED 两条失败（`clear_session_id_drops_context_usage_but_keeps_runtime_selections`、`context_reset_drops_the_persisted_usage_snapshot`），GREEN aionui-db 373 + aionui-ai-agent 1046 passed，clippy/fmt 通过。详见 `docs/fork/bugs/BUG-085.md`。

**关联**

REQ-021（占用提示）、BUG-045 / BUG-052（usage 快照语义）、BUG-083（同一会话的咨询门问题）。

<a id="bug-086"></a>

### BUG-086 成员工具执行期间状态显示 idle

**现象（用户实测，2026-12-12 16:13）**

1. 右侧团队页成员状态圆点显示灰色（idle），但成员实际在跑 cargo/rustc 工具；会话在 16:13:02 刚发出进度 text「RED 已取证…正在跑测试验证」，随后仍在等工具结果。
2. 左侧团队列表「AionUi开发团队」的图标在成员忙碌时**不再转圈**；用户确认两者是同一问题——都取 `team.agentStatusChanged`。

**复现步骤**

1. 给 teammate 派一个会跑长命令的任务（cargo test / 长编译）；
2. 在工具执行期间观察右侧成员圆点与左侧团队图标；
3. 观察后端：`team_members` 返回该 slot `status: "idle"`，而系统中存在该成员启动的编译进程。

**证据（P5-247 只读定位）**

1. `crates/aionui-team/src/scheduler/state.rs:7-20` 是团队状态的唯一写入点（写 slot + 广播 `team.agentStatusChanged`）；conversation 层没有任何 `set_status` 调用。
2. 事件循环转换点：批次开始 `event_loop.rs:199` → Working；正常回合结束 → `finalize_turn` → `mark_idle`（`state.rs:46`）→ Idle；steer 折入后立即 Idle（`:357`，本次未触发，当日 0 条 steer 日志）；skip/取消/失败分支见 `:393/:413/:426/:432/:501`。
3. 16:13 现场：08:12:47Z `workflow progress card settled` → 08:12:49Z `session-pump: content after settled terminal — CLI-initiated turn begins（ToolCall）`、`background stream: CLI-initiated turn started ... claimed:false`、turn_023fecf3 开始 → 08:13:03Z Finish；cargo/rustc 创建于 16:13:01 本地（08:13:01Z），正落在该 orphan 回合内，团队调度器全程不知情。
4. 前端无责：`useTeamSession.ts:42-70` 只在快照有 `status_from_backend` 时覆盖并合并 WS 事件；`teamMapper.ts:61-75` 把 idle 映射为 idle，后端说 idle 就显示灰色/不转圈。

**影响面**

- Lead 误判成员空闲 → 重复派工、误判卡死、任务板状态与真实进度不一致；左侧团队图标失去“正在工作”的提示作用。

**根因**

- 团队状态建模的是「mailbox 批次/团队回合的生命周期」，不是「会话级 agent 活动」。CLI 自发 continuation（orphan turn）与回合结束后的后台 workflow/工具没有同步到 team scheduler，状态停在上一批次结束时的 Idle。
- 次要代码缺陷（事实、本次未触发）：steer 分支 `event_loop.rs:357` 把批次折进**仍在运行**的回合后立即置 Idle；若该回合随后继续跑长工具，也会出现“忙碌却 idle”。
- BUG-050 修的是可见性/传输（REST status + WS 事件 + 前端 re-seed），不是本次的语义缺口。

**修复方向（不实现，排下一批）**

1. `background_stream` 的 orphan turn Start/Finish 为团队绑定会话同步状态：started→Working、finished 且无活跃回合→Idle（需要把 team scheduler 端口注入 conversation 层）。
2. 或团队状态查询/广播合并会话 runtime：`active_turn_id_for(conv)` 存在即视为 Working（REST `get_team` 与 WS 统一口径）。
3. 修 steer 分支：折入后不要立即 Idle，等被折入回合的 terminal 再置 Idle。
4. 观测：状态变更目前只有 debug 日志（`state.rs:18`），建议提到 info 并带原因（batch_start / steer / orphan_start / turn_end）。

**状态**

fixed（单测验证，真机待验）。修复提交：AionCore `47f86f97`「fix(team): report working while a conversation turn is active」——新增 `ActiveTurnProbe`（`ports.rs:212`，`TaskStatusProbe` 读 `IAgentTask::status()`），`effective_status`（`scheduler/state.rs:51-57`）在 stored=Idle 且会话 turn 活跃时投影 Working，`get_team`/`list_teams`（`response_builder.rs:56`）与 `agentStatusChanged` 广播出口都走合并；steer 折入后改 `spawn_idle_reconcile`（`state.rs:85-120`，250ms/上限 30min）；状态日志 info（`agent status changed` + stored/effective）。AionUi `3ebcfb193`：`teamListPolling.ts` 自适应轮询（空闲 30s、working 3s、后台跳过），左侧转圈数据源加成员 working 快照。RED 3 条失败；GREEN team 539+274 passed、前端 11 files/71 passed，clippy/tsc/lint/fmt 通过。真机未验证。详见 `docs/fork/bugs/BUG-086.md`。

**关联**

BUG-050（状态可见性，已修）、BUG-046（steer 入队时机）、REQ-023/REQ-026（团队受理与运行态）。上游无对应 issue。

<a id="bug-087"></a>

### BUG-087 微信文件发送评估：仅文本出站、入站媒体丢弃（上游 #4331，评估待排期）

**现象**

- 用户在微信会话里要求发送文件/图片时，渠道只发出文本，附件丢失（上游 #4331；本地未真机复现，BUG-055 入册时同样未复现）。
- 对方发纯图片/文件时，入站消息被丢弃，不进入会话。

**本地代码事实（2026-12-12 只读核对）**

1. **出站只发文本**：`crates/aionui-channel/src/plugins/weixin/plugin.rs:155-166` 只取 `message.text` 调 `api.send_message`；`api.rs:183-219` 构造的 `item_list` 只有一个 `ITEM_TYPE_TEXT` item；`image_url/file_url/file_name/media_actions` 未参与发送。
2. **入站丢媒体**：`plugin.rs:339` 解构出 `_has_media` 但未使用；`extract_content`（`:379-421`）对 `item_type` 2/4 只置 `has_media=true`（`:405-407`），不产出附件；`attachments: None`（`:365`）；纯媒体消息被 `if text.is_empty() { return; }`（`:341-343`）直接丢弃。
3. **消息结构有媒体字段但无构造**：`UnifiedOutgoingMessage`（`crates/aionui-channel/src/types.rs:360-385`）含 `image_url/file_url/file_name/media_actions`；全仓出站构造点 `grep` 均为 `None`，无 `Some` 命中。
4. **AionCore 无 ilink 媒体实现**：`getuploadurl` / `CDN_BASE_URL` / `x-encrypted-param` 在 AionCore 源码零命中；`weixin/api.rs` 只有二维码、`getupdates`、`sendmessage`（`:118,139,165,183`）。
5. **依赖现状**：workspace 只有 `aes-gcm = "0.10"`（`AionCore/Cargo.toml:115`），无 `aes`、无 `md-5`。

**参考实现（上游 PR #1993；源文件已从工作区删除，从 git 历史读取）**

- AionUi 提交 `6b47d79bd`「feat(weixin): support channel file send protocol (#1993)」，涉及 `src/process/channels/plugins/weixin/WeixinMonitor.ts`、`src/process/channels/utils/channelSendProtocol.ts` 等；后在 `d91be9c42`「refactor(channel): delete src/process/channels/」中删除。
- 参考流程（`git show 6b47d79bd:<path>` 核对）：解析 `[AIONUI_CHANNEL_SEND]` 块并做工作区路径校验（`channelSendProtocol.ts`）→ `AES-128-ECB` 加密（`WeixinMonitor.ts:254-255`）→ `ilink/bot/getuploadurl`（`:273`）→ CDN 上传并读响应头 `x-encrypted-param`（`:304-350`）→ `ilink/bot/sendmessage` 发 `image_item`/`file_item`，字段 `encrypt_query_param` / `aes_key` / `encrypt_type:1` / `mid_size` / `file_name` / `len`（`:409-450`）。
- **协议字段标注：参考实现依据，官方文档未验证。** 本地未抓包、未调用真实 ilink 媒体接口，字段语义以该实现为准。

**评估结论（P5-260，未实施）**

- 可做，工作量中高。修复范围 4 层：①渠道 send 协议解析（`[AIONUI_CHANNEL_SEND]` + 路径/工作区校验）；②技能注入（weixin-file-send 类 SKILL）；③出站接线（把 `UnifiedOutgoingMessage` 的媒体字段真正构造出来）；④weixin API/plugin 的媒体上传与发送。估算 7–8 文件、15–20 测试（**估算值，未实施**）。
- 依赖：需新增 `aes`、`md-5`（AionCore 现只有 `aes-gcm`）。
- 风险：ilink 协议无官方文档（只有参考实现）；新增加密依赖；路径穿越/工作区边界安全；入站媒体仍不通。
- 文本链接替代不可行：本地文件路径对微信用户不可达（推断，未真机验证）。

**状态**

已评估待排期（2026-12-12 Lead 决定排期，不立即修）。本次无代码改动。

- 当前状态（P5-288 审计）：B 类未修。出站 `weixin/plugin.rs:155-166` 只发 text；入站 `:341-346` 丢纯媒体；待依赖审批（aes/md-5）与真机。

与 BUG-055 的关系：[BUG-055](#bug-055) 是同一上游 issue #4331 的原始入册（同样指向 `weixin/plugin.rs:155-166`）；本条承载 P5-260 评估结论并作为主条目；BUG-055 已标 `duplicate` 并保留原始证据。

**关联**

BUG-055（同一上游 #4331 原始入册）、BUG-056（飞书 post 富文本入站丢弃，同类渠道媒体缺口）。

<a id="bug-088"></a>

### BUG-088 agent 已 idle 但 UI 仍显示「正在处理中…」且计时持续增长

**现象**

- 用户截图（2026-12-12 约 23:0x，Lead 提供）：诊断工程师会话底部显示「正在处理中…（137 分 14 秒）」，持续时间持续增长。
- 同期 `team_members` 该 slot 为 `idle`；DB 会话 811124ce 最新消息 20:48:54（text）、`acp_session.session_status=idle`、`last_active_at 20:48:55`。
- Lead 另一会话 176417eb（23:11:45 turn 开始、23:11:48 首可见输出、23:11:51 tool_call；DB idle）UI 显示「正在处理中……已排队 1 条」。

**证据（只读）**

- AionCore 日志（UTC；本地 +8）：
  - `12:48:29.134Z feedback.runtime.turn_start` turn_85eaf216（conv 811124ce）。
  - `12:48:55.182Z feedback.runtime.turn_terminal event_type=Finish elapsed_ms=26049 error_code=None`。
  - `12:48:55.186Z conversation runtime turn claim released`。
  - 同段 `team work batch terminal` → `team.agentStatusChanged status=idle` → `team work slot quiescent`（slot 01a26468-7fdc-7ac2-8d8d-0e3a1353915c）。
  - `12:48:55.389Z message lifecycle echo phase=Completed`。
- DB：`session_status=idle`、last_active 20:48:55（Lead 核实）。
- API 调用（12:49:00–14:16:00Z）：811124ce 的 messages/slash-commands/config-options 有请求，但**没有** `/api/teams/{id}/run-state` 请求；全天 run-state 请求在 12:02:03Z 之后直接跳到 14:16:03Z。
- 代码：
  - 后端终态：`terminalize_batch` 置 `slot.active=None` 并 `publish_slot_work_snapshot`（`crates/aionui-team/src/work_coordinator/coordinator.rs:976-1002`）；快照 idle 判定在 `work_coordinator/snapshot.rs:118-160`；`get_run_state` 从内存 snapshot 返回（`crates/aionui-team/src/service.rs:2328-2355`）。
  - 前端团队路径：`buildTeamSendRuntime` 的 `loading` 由 `isTeamWorkProcessing(work)` 决定（`packages/desktop/src/renderer/pages/team/components/teamSendRuntime.ts:188-203`）；`slotWork` 来自 `useTeamRunView`。其孤儿对账 `hasOrphanedProcessingWork` 在 `state.activeRun` 存在时直接 false（`hooks/useTeamRunView.ts:96-111`），对账 effect 500ms 后跑一次、失败重试（`:281-300`）。
  - 前端非团队路径：`useAcpMessage` 在 `finish` 事件清 running/aiProcessing（`platforms/acp/useAcpMessage.ts:385-390`）；hydration 若读到 `is_processing=true` 会置 running 并恢复计时（`:664-672`），此后无周期性复核。
  - 计时：`ThoughtDisplay` 用 `startedAtMs` 每秒 `Date.now()-startedAtMs`（`components/chat/ThoughtDisplay.tsx:58-110,140-150`）；团队 `startedAtMs=work.active_turn_started_at_ms`（`teamSendRuntime.ts:203`）。

**判定 (a)/(b)**

- (a) 回合真实未结束：**否**。Finish、claim released、batch terminal、slot quiescent、DB idle 均在 20:48:55 完成，之后无该会话 turn 日志（直到 23:12 的新回合）。
- (b) 回合已结束、前端未清 running：**是（主结论）**。UI 计时从 20:48 起累计，后端已 idle。
- 具体漏清分支（推断，未定）：
  1. 团队路径：`slotWorkChanged` 帧丢失 + `activeRun` 残留非终态 → `hasOrphanedProcessingWork` 不触发，`useTeamRunView` 不再 reconcile；与「停滞区间无 `/run-state` 请求」一致。
  2. 非团队路径：视图在回合运行中打开（hydration 置 running），但 `finish` 帧未到达 → 无周期性复核；同样符合「无 run-state 请求」。
  - 现有证据无法区分两者：需 renderer console（`[Renderer:teamRunView]` / `[RequestTrace]`）或复现时观察 `/run-state` 是否被调用。

**影响**

- 用户误以为会话仍在执行，无法判断何时可发消息；计时无上限增长。

**修复（AionUi `9642bb2d2`）**

1. 残留 run 抑制：`isResidualWorkFromSupersededRun`（`teamSendRuntime.ts:107-114`）判定 slot work 的 `team_run_id` 与当前 `activeRun.team_run_id` 不一致时，`loading=false`、`queuedCount=0`、`statusText=undefined`、`startedAtMs=null`（`:206-221`，`sessionStopped` 除外）。
2. 团队对账去短路：`hasProcessingSlotWork` 不再因 `activeRun` 为真而返回 false（`useTeamRunView.ts:106-118`）；有 activeRun 走 30s 心跳（`ACTIVE_RUN_RECONCILE_MS`，`:29`），无 activeRun 走 500ms 孤儿对账（`:310-331`）。
3. 非团队周期复核：`RUNNING_RECHECK_MS=30_000`（`useAcpMessage.ts:97`），running 期间每 30s 读 `getConversationOrNull`，`is_processing=false` 即清 running/aiProcessing 并 `markTurnEnded()`（`:717-752`）。

**验证**

- 单测 6 files +265/-15：`teamSendRuntime.test.ts`、`useTeamRunView.dom.test.tsx`、`useAcpMessage.dom.test.ts` 覆盖三条路径；GREEN 142 passed（Lead 实跑记录，本次回填未重跑）。
- 原始 137 分钟现场未复现；30s 为方向性复核间隔，最坏会多显示约 30s。

**与 BUG-076 / BUG-089 的关系**

- BUG-076 是 release claim 前等后台排空；本次 claim 与 Finish 同一秒释放、无后台等待日志，故不支持 BUG-076 相关（推断）。
- BUG-089 已入册：[#bug-089](#bug-089)。/compact 被 aioncore 重启中断且无重试，属另一条 turn 终态缺陷。

<a id="bug-089"></a>

### BUG-089 /compact 被 aioncore 重启中断且无重试（60–70% 压缩未生效）

- 问题：模型已批准压缩、`/compact` 已 Started，但 aioncore 重启带走 CLI，压缩无 Completed、无重试；60–69% 的模型 decline 属设计内行为。
- 本地位置：compact 直发 `IAgentTask::send_message`（`session_agent.rs:921-946`）；`pending_compact` 持久化（`:1342-1353`，DB `acp_session.rs:46-64`、`sqlite_acp_session.rs:127,189-197`）；启动恢复 `resume_pending_compact`（`:4924-4987`）；latch 按效应（`:288-300,352-395`，`MAX_COMPACT_SILENT_RETRIES=2`，`:3639`）。
- 证据等级：事实（日志时间线与代码已核对）；重启原因未验证；修复为单测验证、真机待验。
- 优先级：中
- 状态：fixed（单测验证，真机待验；AionCore `d25bbadb`）
- 证据：14:16:07.745Z compact_now 批准 → 07.746 Queued → 07.955 Started（无 Completed）；14:16:19.849Z ws closed；14:16:23.031Z 新 aioncore startup；14:16:38.284Z seeded 69%。15:12:04 第二次批准正常 Completed（70→6）。全天 31 条 compact 仅此 1 条缺失，811124ce 9/9、84c6f3c8 2/2 正常。
- 修复：`pending_compact` 记录落 `$.runtime.pending_compact` 兄弟键（client_msg_id/percent/at_ms/attempts/status）；启动 `resume_pending_compact` 仅在 `status=pending` 且 `attempts=0` 时重排一次，usage 已低于 consult 起点的陈旧记录清除；latch 改为按 usage 实际下降/terminal <75 置位，静默失败同区间重试 ≤2 后置 latch；compact 日志补 `phase/percent/elapsed_ms/client_msg_id/attempts`。
- 测试：`cargo test -p aionui-ai-agent -p aionui-conversation` 1725 passed / 0 failed；fmt exit 0；clippy `-D warnings` exit 0（Lead 实跑，本次回填未重跑）。真机「压缩中重启」未复现。
- 复发判据：compact 有 `Started` 无 `Completed` 且同时段进程重启过；重启后应见 `compact: re-scheduling a pending compaction from a previous process`（phase=resume），缺失即恢复未触发；静默失败见 `compact: terminal without a usage drop; another compaction attempt is allowed`（≤2 次）或 `compact: silent failure retry budget exhausted; keeping the force latch set`；成功见 `compact: outstanding compaction settled`。
- 详述：[bugs/BUG-089.md](./bugs/BUG-089.md)。

<a id="bug-090"></a>

### BUG-090 附件图片缩略图比例丢失（上游 #4277）

- 上游编号：#4277
- 问题：附件缩略图固定 60×60，宽图/高图显示时比例失真（视觉上像被拉伸或裁切）。
- 本地位置：`packages/desktop/src/renderer/components/media/FilePreview.tsx:127-150`
- 证据等级：事实（提交与代码已核对）；单测新增 4 条，Lead 报告实跑，本次回填未重跑；真机视觉未验
- 优先级：低
- 状态：fixed（单测验证，真机视觉待验；AionUi `bc5a7a404`）
- 根因：Arco `Image` 把 `className`/`style`/`width`/`height` 落在 wrapper `div`（`node_modules/@arco-design/web-react/es/Image/image.js:180-181`），内层 `<img>` 固定是 `arco-image-img`，只带 width/height 属性。原 `className='object-cover'` 作用在 wrapper 上不生效，内层按默认 `object-fit: fill` 把画面填满 60×60，宽高比丢失。
- 修复：`className='[&_img]:object-contain'` 用 UnoCSS 任意变体命中内层 `<img>`，在 60×60 内留边而不裁切；外框加 `bg-3`，加载占位与留边同色，避免加载前后跳动。
- 测试：`tests/unit/renderer/FilePreview.dom.test.tsx:43-108` 4 条（内层 img 存在、wrapper 带 contain 且全树无 `object-cover`、60×60 与 `bg-3`、占位、非图片卡片不变）。
- 复发判据：附件缩略图中的宽/高图比例再次失真；或源码重新出现 `object-cover`（`rg -n "object-cover" packages/desktop/src/renderer/components/media/FilePreview.tsx` 命中）。
- 真机验证点：上传宽图与高图各一张，60×60 框内完整显示原始画面，留边与外框同色。

<a id="bug-091"></a>

### BUG-091 开机启动关闭后开关弹回开启（上游 #4281）

- 上游编号：#4281
- 问题：关闭「开机启动」后开关又显示开启；实际开机是否仍自启取决于残留的启动项。
- 本地位置：`packages/desktop/src/process/bridge/applicationBridge.ts:53-68`（读取）、`:84-109`（写入）
- 证据等级：事实（提交与代码已核对）；单测新增 3 条，Lead 报告实跑，本次回填未重跑；Windows 注册表真机未验
- 优先级：低
- 状态：fixed（单测验证，Windows 注册表真机待验；AionUi `289b16a8a`）
- 根因：读取时在 win32 用 `openAtLogin || executableWillLaunchAtLogin`。Electron 文档写明后者忽略 `args`，只要该可执行文件以任意参数随登录启动就为 true；本应用只管理 `--start-on-boot` 这一条，OR 会把其他启动项算进来。写入时关闭分支仍固定传 `enabled: true`，在 Windows 留下 startup-approved 注册表项，读回状态不干净。
- 修复：只认 `openAtLogin`；Windows 的 `enabled` 跟随开关值，关闭时显式写 `false`。
- 测试：`tests/unit/process/bridge/startOnBoot.test.ts:49-105` 3 条（其他启动项存在时仍报关闭、关闭不传 `enabled:true`、on→off 往返保持关闭）。
- 复发判据：关闭后开关弹回开启；`getLoginItemSettings()` 返回 `openAtLogin=false` 且 `executableWillLaunchAtLogin=true` 时仍显示开启；关闭调用仍带 `enabled:true`。
- 真机验证点：Windows 上 on→off 一轮后重启，系统不自启 AionUi，开关保持关闭，`HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 无对应项。

<a id="bug-092"></a>

### BUG-092 权限选择器缺少 Claude auto 模式（上游 #3864）

- 上游编号：#3864
- 问题：Claude 直连会话的权限选择器没有 `auto`，用户无法显式选择。
- 本地位置：AionCore `crates/aionui-session/src/adapter/claude.rs:157-195`（picker，`auto` 追加于 `:189-193`）；`:126-130`（`is_valid_claude_permission_mode` 仍接受 auto）；`crates/aionui-session/src/backend/claude_conn.rs:154`（转发 `--permission-mode`）
- 证据等级：事实（代码、提交与 `claude --help` 2.1.337 输出）；真机未验
- 优先级：低
- 状态：fixed（单测验证；AionCore `6420a61e`）
- 根因：旧实现要求 `modelInfo?.supportsAutoMode === true` 才 advertise auto；直连 CLI 的 `initialize`/`system.init` 不返回该字段，于是故意省略 auto。但 CLI 本身仍接受 `--permission-mode auto`（`claude --help` 2.1.337 的 choices 含 auto），picker 的省略变成了能力缺失。
- 修复：picker 在既有 5 项之后追加 `{ id: "auto", name: "Auto", description: None }`，不改变原 5 项顺序；`auto` 的描述留空——没有批准来源能说明其内部行为，不写猜测文案。spawn 白名单原本就接受 auto，写入路径无需改动。
- 测试：`adapter/claude.rs:3510`（picker 含 auto 且原 5 项未丢）、`backend/claude_conn.rs:3772`（mode=auto 时参数含 `--permission-mode auto`）。
- 复发判据：权限选择器再次缺少 Auto；`claude_permission_modes()` 不返回 `auto`；`build_claude_init_args` 对 `mode=Some("auto")` 不产生 `--permission-mode auto`。

<a id="bug-093"></a>

### BUG-093 助手头像上传后不显示（保存本地路径、展示层拒绝；上游 #4265）

- 上游编号：#4265
- 问题：在助手设置里选择图片作为头像，保存后不显示，回退为默认图标/emoji；桌面本地与 WebUI/远程表现可能不同。
- 本地位置（断点链）：
  - 选择：`packages/desktop/src/renderer/pages/settings/AssistantSettings/AssistantEditorSections.tsx:225-243`，`setEditAvatar(nextAvatar)`（`:239`）保存的是 `dialog.showOpen` 返回的本地绝对路径；`fs.getImageBase64` 只用于编辑态预览（`:238-240`）。
  - 保存：`pages/settings/AssistantSettings/index.tsx:115` 把 `editor.editAvatar` 原样写入 `avatar`。
  - 展示：`utils/model/assistantAvatar.ts:18-26` 的 `isLikelyLocalFilePath` 识别盘符路径、`/Users/`、`/home/` 等；`pages/settings/AssistantSettings/assistantUtils.ts:35-45` 的 `resolveAvatarImageSrc` 在 `:39` 对本地路径直接返回 `undefined`；`resolveAssistantAvatar`（`assistantAvatar.ts:28-40`）同样回退 fallback。
- 证据等级：事实（代码链路与 file:line 已核对）；桌面 vs WebUI 差异未真机复现
- 优先级：中
- 状态：fixed（单测/E2E 覆盖；真机待验）
- 根因：`avatar` 字段期望 URL 或后端资产路径，前端却持久化本地文件路径；展示层有意拒绝本地路径（避免渲染层/远程客户端读取本机文件）。桌面端即使路径可读也过不了展示层；WebUI/远程则连文件都不可达。
- 修复（2026-12-13）：
  - AionCore `fa41dc75`：新增 `POST /api/assistant-avatars`（multipart `file`）——按 magic bytes 识别 PNG/JPEG/WebP/GIF，路由级 `DefaultBodyLimit` 2 MiB（超限 413），staging 落 `<data_dir>/assistant-avatar-uploads/users/<user>/`、24h TTL；`GET/DELETE /api/assistant-avatars/{id}` 预览/丢弃；保存助手时校验 staging 归属（跨用户 404），复制字节到托管头像目录并删除 staging。上传内容不写日志。
  - AionCore `03641245`：`assistants_e2e.rs` 补上传/预览/鉴权/消费 E2E。
  - 前端 `6820ab507`：`assistantAvatar.ts` staging 上传/删除客户端，`useStagedAssistantAvatar` 换图清理上一张、取消/关闭编辑器清理未消费 staging、保存成功后标记已消费；`AssistantEditorSections` 选择图片改为上传 staging 并把 avatar 字段设为返回 URL。
- 复发判据：保存后的助手记录 `avatar` 仍为 `C:\...`/`/Users/...`/`/home/...` 本地绝对路径；或 staging 保存后仍能 `GET /api/assistant-avatars/{id}`（未被消费）；或跨用户读取同一 staging id 返回 200。
- 需补观测：桌面与 WebUI 各上传一次（含 >2 MiB 与伪造扩展名文件），记录保存后的 `avatar` 值、413/404 响应、staging 目录是否清理。

<a id="bug-094"></a>

### BUG-094 自定义 Anthropic provider 无法附加 HTTP 头（上游 #4284）

- 上游编号：#4284
- 问题：自定义 Anthropic 兼容 provider 需要额外请求头（beta、网关鉴权等），当前配置无法注入。
- 本地位置：
  - AionCore 只把 compat 的 `default_max_tokens`/`model_max_tokens`/`openai_api_mode`/`max_tokens_field`/`api_path` 传给 aionrs（`crates/aionui-ai-agent/src/manager/aionrs/agent.rs:46-57,219-225`）。
  - aionrs v0.2.16 `ProviderCompat`/`TransportCompat` 无自定义头字段（`~/.cargo/git/checkouts/aionrs-*/7d1aabc/crates/aion-config/src/compat.rs:12-59`）。
  - provider 请求头硬编码：`anthropic-version` 与按缓存开关的 `anthropic-beta`（同 checkout `crates/aion-providers/src/transport.rs:127-130`）。
  - aionrs 配置里的 `headers` 字段只属于 MCP server（`crates/aion-config/src/config.rs:61-62`），不是 provider 头。
- 证据等级：事实（AionCore 与 aionrs 两侧代码已核对）；未真机复现
- 优先级：中
- 状态：open（依赖 aionrs）
- 结论：AionCore 无法单独修复。需要 aionrs 在 `ProviderCompat`/`TransportCompat` 增加 extra headers 并由 provider transport 合并，AionCore 再把配置 UI/DB 字段映射过去；在此之前不要在前端伪造。
- 复发判据：自定义头保存后，代理/抓包中 provider 请求仍无该头；或 aionrs 升级后 `ProviderCompat` 仍无 headers 字段。
- 需补证据：目标 provider 要求的具体头名与值（脱敏）、aionrs 版本、抓包原文。

<a id="bug-095"></a>

### BUG-095 `bg-bg-*`/`border-border-*` 不产 CSS，背景与边框静默失效

- 上游编号：无（本仓 UI）
- 问题：大量元素写了 `bg-bg-*`、`border-border-*`，DevTools 中无对应规则，背景/边框静默失效，主题下出现透明或黑边。
- 本地位置：`uno.config.ts:30-43`（背景 token 为 `base` 与裸数字键 `1..10`，没有 `bg` 键）、`:50-56`（边框 token 为 `b-base`/`b-1` 等，没有 `border` 键）
- 证据等级：事实（配置与提交已核对；残留 grep 本次实跑）
- 优先级：低
- 状态：fixed（静态替换；真机视觉未验）
- 根因：UnoCSS 按 token 键生成 utility。`bg` 主题下的键是 `base`/`1`/`2`…，所以有效类是 `bg-base`、`bg-1`；`bg-bg-1` 要求存在 `bg` 下的 `bg-1` 键，实际没有，类不产 CSS。边框同理：有效类是 `border-1`、`border-b-1`，`border-border-*` 不存在。
- 修复：`a76825d9f` 替换 31 个文件 66 处背景类（`bg-bg-*` → `bg-*`）；`b9ff530c3` 替换 42 个文件的边框/宽度类（`border-border-*` → `border-*`/`border-arco-*`）。纯类名替换，无行为改动。
- 测试：未新增单测（纯类名替换，不改逻辑）；残留检查 `rg -n "bg-bg-|border-border-" packages/desktop/src` = 0（本次实跑）。
- 复发判据：上述 grep 出现非零命中；或元素背景/边框与主题不符，且 DevTools 中该类没有 CSS 规则。
- 真机验证点：浅色/深色主题各扫一遍设置页、团队页、预览面板，确认背景与边框可见且颜色正确。

### BUG-096 上传 50 个文档后界面卡死（上游 #4264）

- 上游编号：#4264
- 现象：一次选择/拖入几十个文档后，附件区卡顿甚至长时间无响应；界面只剩上传转圈。
- 复现：会话发送框一次添加 50 个文档（含大文件或图片更明显），观察 attach 后 chips 挂载与上传阶段。
- 根因（P5-311 只读定位）：① 附件列表不虚拟化，`HorizontalFileList` 是全量 flex 容器；② 每个 `FilePreview` 挂载都发一次 `/api/fs/metadata`，图片还各拉整图 base64；③ `FileService.processDroppedFiles` 严格逐个 `await` 上传，全部完成才一次性回填，期间 UI 只转圈；未发现 O(n²) 的 setState/解析，渲染进程也不做 base64 读文件。
- 修复：
  - `688190b33`：`HorizontalFileList` 去掉 `children` 依赖，改 ResizeObserver + MutationObserver（只在结构变化时重算，并观察每个 child 尺寸）；`FilePreview` 新增 `size` prop 并复用上传缓存 `getUploadedFileMetadata`，已知大小不再请求 metadata；`FileService` 改为最多 4 个并发上传、逐个完成即回填（`UPLOAD_CONCURRENCY=4`，`runWithConcurrency`）。
  - `9e30d707f`：新增 `imageBase64Queue.ts`（`IMAGE_BASE64_CONCURRENCY=3`），图片缩略图用 IntersectionObserver 懒加载，离屏/卸载时 abort，排队项取消后不再请求。
- 验证：新增 `tests/unit/renderer/fileServiceConcurrency.dom.test.ts`、`horizontalFileList.dom.test.tsx`、`FilePreview.dom.test.tsx` 用例（提交内含）；本次回填未重跑测试，未真机复现 50 文件场景。
- 复发判据：附件区一次挂载 >10 项时仍对每项发 `/api/fs/metadata`；上传日志/网络面板显示同一时刻只有 1 个 upload 且完成前无任何 chip；`HorizontalFileList` 的 effect 依赖重新出现 `children`；图片缩略图未进入视口就出现 `/api/fs/image-base64` 请求。
- 关联：BUG-090（缩略图比例）、BUG-093（头像上传）；P5-311 定位报告。

### BUG-097 Kimi(ACP) TodoList 不渲染卡片、堆在 View Steps（上游 #4266）

- 上游编号：#4266
- 现象：Kimi 的待办清单不显示为计划卡片，只作为普通工具步骤堆在 “View Steps”。
- 复现：用 Kimi（ACP）触发一次会创建 todo 的任务，观察聊天区是否有 Plan 卡片、View Steps 是否残留 SetTodoList。
- 根因（P5-313 只读定位）：ACP 把 todo 当作普通 `ToolCall` 发来（Kimi 原生 wire 为 `SetTodoList` + `rawInput.todos[{title,status}]`），而 ACP 翻译层没有 todo 特判；前端把非 diff 的 `acp_tool_call` 一律归入 `tool_summary`（View Steps）。只有 Claude 直连适配器把 `TodoWrite` 特判成 Plan。ACP 线上帧形状未抓包，属基于原生 wire 的推断。
- 修复（`3e1f7ede`，AionCore）：`translate.rs` 新增 `session_notification_to_events_with_todo_ids` / `todo_plan_entries`：优先识别 `rawInput.todos`，回退 title 含 todo/set_todolist；命中后发 `AgentStreamEvent::Plan` 并记住 tool_call_id，抑制该调用的后续 `ToolCallUpdate`（含配对 tool_result），避免 View Steps 残留；状态映射到既有 snake_case plan 状态。Claude 直连特判不变。
- 验证：提交内含 81 行 `mod.rs` 测试与 translate 测试；本次回填未重跑；**无真实 ACP 帧**，真机 Kimi 未验。
- 复发判据：Kimi 回合的 `acp_tool_call` 里仍出现 title/`rawInput` 命中 todo 的 tool_call；或 Plan 事件已发但 View Steps 仍残留同一 `toolCallId`；或新 agent 的 todo 工具名/字段不匹配导致回退为工具卡。
- 关联：BUG-078（ACP hooks 转义）；P5-313 定位报告。

### BUG-098 生成的图片不在聊天中显示（上游 #4268）

- 上游编号：#4268
- 现象：图片生成成功后聊天里只看到路径/文字，没有缩略图。
- 复现：用内置图片生成（`aionui_image_generation`）生成一张图，观察回复气泡是否有缩略图。
- 根因（P5-322 只读定位）：内置图片生成 MCP 只返回文本；ACP/直连 Session 工具结果里的 image content 不产生可渲染路径（翻译层丢弃 / 前端只认 `rawOutput.image.path` 或 `saved_path`）；assistant 消息原本不解析 `[[AION_FILES]]`，裸路径也不会自动变图片。
- 修复（`0570e9f83`，AionUi）：`imageGenCore.appendGeneratedImageMarker` 在生成成功时追加 `[[AION_FILES]]` + 图片绝对路径，内置 MCP 返回该文本；`fileMarker.parseAssistantImageMarker` 仅在 assistant 消息中解析该标记且只接受图片扩展（png/jpe?g/webp/gif）；`MessageText` 对 assistant 消息用该解析器，并用 `isPathInsideWorkspace` 只渲染 workspace 内的图片，workspace 外路径并回文本、不发起图片请求。
- 验证：新增 `tests/unit/chat/imageGenMarker.test.ts`、`fileMarker.test.ts`、`messageText.dom.test.tsx` 用例（提交内含）；本次回填未重跑，未真机验证生成图。
- 复发判据：生成成功但回复中没有 `[[AION_FILES]]` 块；或 assistant 回复里的图片路径在 workspace 内却没有缩略图；或 workspace 外路径触发了 `/api/fs/image-base64` 请求（应只显示文本）。
- 关联：BUG-096（缩略图并发/懒加载）；P5-322 定位报告。

### BUG-099 创建团队后不能更换 Leader（上游 #4269）

- 上游编号：#4269
- 现象：团队创建后无法把某个成员提升为 Leader；只能删团队重建。
- 复现：创建含 ≥2 成员的团队，尝试把 teammate 设为 Leader——此前无入口。
- 根因（P5-319 只读定位）：Leader 是角色标记（`TeamAgent.role` + `teams.lead_agent_id`），运行期按 `find_lead_slot_id()` 动态解析；缺一个写路径：无更换 API、scheduler 无改角色方法、前端无入口。`add_agent` 只允许 teammate、`remove_agent` 拒绝移除 Lead，恰好保持“唯一 Lead”不变量。
- 修复：
  - AionCore `ae1bb7f7`：新增 `PATCH /api/teams/{id}/agents/{slot_id}/role`（`{"role":"leader"}`）；`change_leader` 在成员锁内校验目标存在、非当前 Lead、非 Removing；活动 team run 或目标 Attaching 时拒绝（`TEAM_MEMBER_BUSY`），已是 Lead 返回 `TEAM_ALREADY_LEADER`；一次 `update_team` 同时写 `agents` 与 `lead_agent_id`，再 `session.set_leader` 交换内存角色、对双方 `require_role_prompt`、写 mailbox 系统通知，并广播两个变更成员。
  - 前端 `e29dd5035`：成员 tab 菜单「设为 Leader」、提权流程与 i18n；`10109acab`：错误码分类（`TEAM_ALREADY_LEADER` → 已 Leader，409/`TEAM_MEMBER_BUSY`/`TEAM_MEMBER_REMOVING`/`TEAM_RUN_ACTIVE` → 忙，其他 → 失败）。
- 验证：`ae1bb7f7` 含 `change_leader_promotes_the_target_and_demotes_the_old_lead` 等单测（校验响应、DB、live scheduler 三方一致）；前端含 `useTeamSessionLeader.dom.test.ts`、`TeamTabs.dom.test.tsx`；本次回填未重跑，真机未验。
- 复发判据：换人后 `teams.lead_agent_id` 与 `agents[].role` 不一致；`find_lead_slot_id()` 仍返回旧 Leader；旧 Leader 仍能调用 spawn/interrupt/shutdown；换人后新 Leader 未收到 role prompt/mailbox 通知；活动 run 期间仍允许换人。
- 关联：BUG-067（团队 MCP auto）；REQ-029 团队模板。

### BUG-100 内存占用高、后台 CLI/aionrs 不退出（上游 #333）

- 上游编号：#333
- 现象：长时间使用后内存升到 2–3G，后台 CLI/MCP 子进程不退出。
- 复现：连续使用多个会话（尤其 aionrs）后保持空闲 >30 分钟，观察任务表与进程。
- 根因（P5-317 只读定位）：空闲扫描器 `collect_idle` 只回收 `AgentType::Acp`；aionrs（每会话持有 `Mutex<AgentEngine>` 与 `Vec<Arc<McpManager>>`）与 Antigravity 任务永不进入空闲列表，只能等会话删除/进程退出；Running 状态永久不回收、live background/active lease 也会无限期保护。
- 修复（`4b4ec5a1`，AionCore）：`collect_idle` 的可回收类型扩为 `Acp | Aionrs | Antigravity`，其余条件不变（`status` 为 None/Finished、`idle_ms` 超阈值、无 live background、无 active lease）；Running 仍受保护。测试同步改名并新增 aionrs/Antigravity 回收、aionrs live background/lease 保护用例。
- 验证：提交内 `task_manager.rs` 测试（`collect_idle_finds_finished_and_warmup_only_stale_managed_tasks` 等）；本次回填未重跑，未真机测内存/进程存活。
- 复发判据：空闲 >30 分钟（默认阈值）后 `collect_idle` 日志中 aionrs/Antigravity 会话未被选中；或 `Idle kill: task removed from manager` 后对应 CLI/MCP 进程仍在；或 aionrs 会话的 MCP 子进程数随会话数线性增长且长期不降。
- 关联：BUG-061（孤儿回收）、BUG-073（DB 自检）；P5-317 定位报告。

### BUG-101 发送键不可配置（上游 #3668）

- 上游编号：#3668
- 现象：只能 Enter 发送，习惯 Ctrl/Cmd+Enter 的用户无法切换。
- 复现：在输入框按 Ctrl+Enter——旧行为不发送。
- 根因：发送判定硬编码为 Enter（Shift+Enter 换行），没有配置项。
- 修复（`f183f7970`，AionUi）：新增配置键 `chat.sendKey: 'enter' | 'ctrlEnter'`（默认 `enter` 保持原行为）；`useChatSendKey` 读写配置（持久化失败保留内存值），`useCompositionInput` 按设置决定 Enter 发送或换行（`ctrlEnter` 时 Enter 换行、Ctrl/Cmd+Enter 发送）；触屏/移动端固定 Enter 换行、按钮发送；系统设置页新增选项与 i18n。
- 验证：`tests/unit/renderer/useCompositionInput.dom.test.ts` 新增 138 行用例（提交内含）；本次回填未重跑，真机未验。
- 复发判据：设置 `ctrlEnter` 后 Enter 仍发送（或 Ctrl+Enter 不发送）；刷新/重启后设置丢失；触屏设备 Enter 变成发送。
- 关联：REQ-011（发送模式）；BUG-014（图片+文字队列）。

### BUG-102 聊天搜索已有入口但命中面过宽、无 FTS/过滤（上游 #4283）

- 上游编号：#4283
- 现象：会话内与跨会话搜索都已有入口，但大库下慢、命中面宽、会话内搜索把整段历史拉进渲染进程。
- 复现：大消息量库中跨会话搜索关键词（观察 `/api/messages/search` 耗时）；或在长会话按 Ctrl/Cmd+F。
- 根因（P5-326 只读评估）：跨会话 `GET /api/messages/search` 用 `m.content LIKE '%kw%'` + COUNT 双全扫（`crates/aionui-db/src/repository/sqlite_conversation.rs:1303-1380`），无 FTS5；`SearchMessagesQuery` 只有 keyword/page/page_size，无 `conversation_id`/类型/隐藏过滤；匹配的是 content JSON，工具参数/路径也会命中。会话内搜索由 `ConversationTitleMinimap` 通过 `loadAllConversationMessagesPaged` 全量加载后前端按问答文本过滤（`useMinimapPanel.ts`）。
- 修复（AionCore `1402e2bf`）：query 增加 `conversation_id`、`types`（逗号分隔，空值→None）、`include_hidden`（默认 false）；未传 `types` 时默认 `text/user/assistant`，显式传入可放开到 `tool_call`/`acp_tool_call`/`thinking`/`plan`；关键词按 `chars()` >200 返回 400 `keyword must be at most 200 characters`；仓储层新增 `SearchMessagesParams`，COUNT 与分页共用同一 WHERE（user 隔离 + LIKE + 可选会话 + `hidden=0` + `type IN (...)`）。
- 验证：新增 `t9_8_default_search_drops_hidden_and_tool_rows`、`t9_9_explicit_types_include_tool_rows`、`t9_10_search_scopes_to_one_conversation`、`t9_11_overlong_keyword_is_rejected`；既有 `t9_7`（用户隔离）与 `t12_4`（SQL 注入）保持通过。conversation/db/api-types/cron 测试全绿、clippy/fmt 通过（Lead 实跑，本次回填未重跑）。真机未验。
- 复发判据：默认搜索再次出现 hidden/工具/thinking/plan 行；`types=acp_tool_call` 等显式类型无效；>200 字符未返回 400 `keyword must be at most 200 characters`；`conversation_id` 指定后仍跨会话；`total` 与 `items` 过滤不一致；`include_hidden=true` 后 hidden 仍被排除。
- 未做：FTS5/trigram 迁移、真实库耗时基线、前端联调（本次前端无需改动，默认过滤自动生效）。会话内搜索仍为前端全量加载后过滤。
- 关联：BUG-096（同轮审计，附件性能）；P5-326 评估报告；详述 [bugs/BUG-102.md](./bugs/BUG-102.md)。

### BUG-103 工具结果里的图片不显示（截图/图表/生成文件）

- 上游编号：无（AionCore/AionUi 内部；关联 #4287 Computer Use 评估）
- 现象：工具返回截图、图表或生成文件时，工具卡片只有文字/步骤，没有缩略图。
- 复现：任何返回 image content 的工具（截图/图片 Read/图表）；修复前 ACP 映射层丢 image，直连 `tool_result_text` 丢 image。
- 根因：ACP `crates/aionui-ai-agent/src/protocol/events/translate.rs::map_tool_call_content` 只保留 `ContentBlock::Text`；直连 `acp_conn.rs::parse_acp_tool_content` 虽解出 `ToolResultContent::Image`，但 `session_agent.rs::tool_result_text` 只拼 Text；前端只按路径渲染（`getAcpImagePath`），普通 `tool_call` 卡片无图片分支。
- 修复：
  - AionCore `5c7c934a`：新增 `crates/aionui-ai-agent/src/tool_images.rs`（`ToolImageStore`，落盘 `<workspace>/.aionui/tool-images/tool-<ms>[-N].<ext>`，MIME 限 png/jpeg/webp/gif，空/超 10 MiB/写失败返回 None，不覆盖，不记字节）；ACP 遇到 `ContentBlock::Image` 落盘并写 `raw_output.image={path,mime_type,source:"tool_result"}`（多图只第一张）；直连把 `ToolResultContent::Image` 落盘并写 `ToolCallEventData.image`（新 `ToolResultImage` 类型）；均降级为 `[image: <mime>, <n> bytes]` 文本占位。
  - AionUi `ed1b0f6a7`：`IMessageToolCall.content.image`、`normalizeToolCall.imagePath`、`MessageToolCall.tsx` 对 workspace 内路径挂 `FilePreview` 缩略图，workspace 外显示文本路径（不请求 `/api/fs/image-base64`）。ACP 卡片无需改，`getAcpImagePath` 已读 `rawOutput.image.path`。
- 验证：`tool_images.rs` 落盘/不覆盖/拒绝无效类型或超限；`translate.rs` 落盘并暴露 path、无法落盘时文本占位；直连 `tool_result_text` 图片用例；前端 `MessageToolCallImage.dom.test.tsx`。本次回填未重跑，真机 CLI 未验。
- 复发判据：工具图片无缩略图且事件无 `raw_output.image.path`/`ToolCallEventData.image.path`；有 `image` 但路径不在 workspace `.aionui/tool-images/` 或目录无对应文件；受支持图片却出现 `[image: ...]` 占位；直连卡片对 workspace 外路径挂载 `FilePreview` 并发起图片请求。
- 未做：按会话删除的 TTL 清理；真实 CLI 图片帧抓包与真机验证。
- 关联：BUG-098（生成图片文本标记路径）、#4287（Computer Use 预览评估）；详述 [bugs/BUG-103.md](./bugs/BUG-103.md)。

### BUG-104 原生 View 菜单缩放绕过 AionUi 缩放状态（上游 #4410）

- 上游编号：#4410
- 现象：用系统菜单 View → Actual Size / Zoom In / Zoom Out 缩放后，页面倍率变了，但设置里的缩放控件、内存中的 `getZoomFactor()` 与持久化 `ui.zoomFactor` 不变；重启后菜单缩放丢失，三处显示互相矛盾。
- 复现：打开应用 → View 菜单点 Zoom In → 页面变大；打开设置/查询 `getZoomFactor()` 仍是旧值；重启恢复旧倍率。
- 根因（事实）：`packages/desktop/src/process/utils/appMenu.ts:55-57` 直接使用 Electron 原生 role（`resetZoom`/`zoomIn`/`zoomOut`），由 Chromium 直接改 WebContents 倍率，不经过 `zoom.ts` 的共享状态与持久化；而键盘路径 `attachZoomShortcutsToWindow` 走 `setZoomFactor` 并持久化。两条路径分叉导致状态脱节。
- 修复：`zoom.ts` 新增 `setZoomFactorPersisted`（`setZoomFactor` + `ProcessConfig.set('ui.zoomFactor')` + `trackPersistedWrite`），`setupZoomForWindow` 键盘路径改为复用同一函数；`appMenu.ts` 三个原生 role 改为 click 回调（Actual Size=1.0；Zoom In/Out 基于 `getZoomFactor() ± UI_SCALE_STEP`）。不给菜单项加 accelerator——快捷键仍由 `before-input-event` 处理，避免双触发；`Ctrl/Cmd+0` 语义保持默认 0.95，菜单 Actual Size 保持 100%。提交 `d5e012a12`。
- 验证：`tests/unit/process/appMenuZoom.test.ts` 4 条（Actual Size=1.0 且持久化、Zoom In/Out 同步内存与持久化、菜单项无 role/accelerator、Ctrl+0 仍 0.95）；`bun x tsc --noEmit` exit 0；本次文件 oxlint 0 errors；oxfmt 通过。`bun run lint` 全仓 exit 1，唯一 error 在未改动的 `tests/unit/mcp/websearch/protocol.test.ts:31`（既有问题）。真机菜单缩放与重启恢复未验。
- 复发判据：菜单缩放后设置控件/`getZoomFactor()` 与持久化值不一致；重启后菜单缩放丢失；菜单项出现 accelerator 导致快捷键双触发（一次按键跳两档）。
- 关联：#4410；BUG-101（同为上游 C 类可配置性修复）。

<a id="bug-105"></a>

### BUG-105 用户粘贴截图发送后消息内显示异常（上游 #4389）

- 上游编号：#4389
- 现象：用户把截图粘贴到发送框，发送后在会话消息中显示异常（裁切/拉伸/不完整）。
- 本地位置：`packages/desktop/src/renderer/components/media/FilePreview.tsx`（消息内附件缩略图）；用户附件经 `parseFileMarker` 解析后由 `MessageText` 渲染。
- 证据等级：推断（Lead 已核对 issue 两张截图，确认路径是「粘贴截图→发送→消息内显示」；issue 无版本、Agent 类型、日志或原始消息 `content`；本地未真机复现）。
- 优先级：低
- 状态：open（待真机验证）
- 候选修复：`bc5a7a404` 已给 `FilePreview` 加 `[&_img]:object-contain`——Arco `Image` 的 className 落在外层 wrapper，内层 `<img>` 保持默认 `object-fit:fill` 会拉伸变形（BUG-090 同源），改成命中内层后可保持比例；图片懒加载（`9e30d707f`，IntersectionObserver + 并发 3 + abort）已在同一文件生效（BUG-096）。两者合起来理论上覆盖该路径，fork.27 未真机验证。
- 真机验证项：在 fork.27 粘贴一张宽图与一张高图 → 发送 → 检查消息内截图是否完整显示、宽高比正确（无裁切/拉伸），且缩略图最终加载出图而非一直占位。
- 无法判定项：issue 未给版本、Agent 类型、原始消息 `content` 或日志；若真机仍异常，需补一条原始消息 content（是否含 `[[AION_FILES]]`）与会话日志后再定位。
- 关联：#4389；BUG-090（缩略图比例，`bc5a7a404`）、BUG-096（缩略图懒加载/并发）、BUG-098（生成图片）、BUG-103（工具结果图片）；P5-341 复核报告（`%TEMP%\p5341-cover-check\report.md`）。

<a id="bug-106"></a>

### BUG-106 上游 #4404：崩溃报告/日志上传开关

- 上游编号：#4404
- 性质：上游 issue 要求「允许用户关闭崩溃报告与每日日志上传」。fork 本地构建默认就没有注入 `SENTRY_DSN`，两项实际上都处于关闭状态，无需代码改动；沿用本地编号习惯记为 BUG-106（同类上游可配置性项见 BUG-101）。
- 优先级：低
- 状态：verified-clean（fork 构建 DSN 为空，功能实际关闭）
- 证据等级：事实（源码、fork.27 打包产物 `app.asar`、构建生成的 NSIS 定义文件均已核对；未真机抓网络日志）
- 证据链（2026-12-13 核对）：
  1. `packages/desktop/src/sentry.ts:116-118`：`initSentry()` 调用 `Sentry.init({ dsn: process.env.SENTRY_DSN, environment: ... })`。
  2. `packages/desktop/electron.vite.config.ts:155`（main）与 `:318`（renderer）：构建期 `'process.env.SENTRY_DSN': JSON.stringify(process.env.SENTRY_DSN ?? '')`，未设置环境变量时内联为空字符串。
  3. `scripts/build-with-builder.js:493-500`：`writeGeneratedSentryDsnInclude` 把 `process.env.SENTRY_DSN || ''` 写入 `resources/windows/support/_sentry-dsn.generated.nsh`，NSIS 安装器与 app 用同一变量，同源为空。
  4. 本地构建未设置 `SENTRY_DSN`（以产物为准，不依赖对构建环境的事后回忆）：fork.27 产物目录 `D:\AionUi\.build\pack-out-p1110`（`AionUi-2.2.2-fork.27-win-x64.exe` mtime 2026-12-13 11:58:17）对应的生成文件 `_sentry-dsn.generated.nsh`（mtime 11:53:18，被 `.gitignore:208` 忽略）内容为 `!define AIONUI_SENTRY_DSN ""`。
  5. `...\win-unpacked\resources\app.asar` 内编译后的 `initSentry()` 为 `Sentry__namespace.init({ dsn: "", environment: ... })`；`runStartupLogReport()` 的 `if (!process.env.SENTRY_DSN)` 闸门被构建期常量折叠成无条件块：`console.info("[sentry] startup log report skipped (SENTRY_DSN not set)"); throw new UnretryableError("no DSN");`——即该构建每次启动都跳过日志上报。asar 内 SDK 文案 `No DSN provided, client will not send events.` 说明空 DSN 时客户端不发事件。
  6. renderer 侧 `packages/desktop/src/renderer/main.tsx:10-32` 初始化未传 `dsn`；`@sentry/electron/renderer/sdk.js:45-52` 默认填 `https://12345@dummy.dsn/12345` 并把事件经 IPC 交给主进程（`sendClientReports=false`、`transport=makeRendererTransport`，`ipc.js:75-91`），主进程无 DSN，故 renderer 事件同样不出网。
- 触发时机（事实）：`packages/desktop/src/index.ts:16` 启动即 `initSentry()`；`:507` 在 renderer 加载完成后 `scheduleStartupLogReport(mainWindow)`，延迟 30s（`sentry.ts:409`）尝试一次每日日志上报（最近 1 天日志、24h 节流，`sentry.ts:341,410`）。
- 关于 `o447951.ingest.sentry.io`：出现在 asar 内 SDK 自带的 `diagnoseSdkConnectivity` 工具函数中，源码注释原文为「`sentry-sdks` org with id 447951 / `diagnose-sdk-connectivity` project / the public key ... which is disabled in the project settings / => this DSN ... (i.e. disabled)」，仅用于显式调用连通性诊断；`packages/` 全仓无 `diagnoseSdkConnectivity` 调用点。不是 fork 的上报目标，不列为风险。
- 表述校准：「崩溃上报不启动」更准确的说法是 Sentry 客户端仍会初始化，但空 DSN 下 SDK 不发送任何事件；每日日志上报则被编译期折叠为必跳过的分支。
- 重新评估条件：构建或 CI 注入 `SENTRY_DSN`（含 NSIS 侧）时两项上报都会恢复，需按 #4404 补用户开关。判据：`app.asar` 内 `initSentry` 不再是 `dsn: ""`，或 `_sentry-dsn.generated.nsh` 非空。上游 CI `.github/workflows/_build-reusable.yml:437,530,561` 会传 `secrets.SENTRY_DSN`；fork 本地构建（`build-with-builder.js` / `scripts/build-fast-debug-*.ps1`，后者未设 env 且未给 `-SentryDsnFile` 时明确警告 "Building without installer/app Sentry reporting"）不经过该工作流，故当前 fork 产物为关闭状态。
- 未验证项：未真机启动 fork.27 抓网络或控制台确认零 sentry 请求；未逐条审查 fork 未来可能启用的其他 CI（Gitea 等）是否有注入 DSN 的路径。
- 关联：#4404；FEATURES「崩溃报告与诊断日志」；BUG-081（同为上游项、本地 verified-clean 的留档先例）。

<a id="bug-107"></a>

### BUG-107 文档预览点击带普通锚点的相对链接被拒

**现象（用户实测，2026-12-13）**

- 在预览里打开 `docs/fork/BUGFIXES.md`，点击表格中的 `[#bug-001](./ISSUES.md#bug-001)`；
- 弹出「该链接指向本地文件，但当前无法确定其所在目录，无法打开。」；
- 同一链接在会话消息的表格里显示为字面文本（另见 BUG-108）。

**复现步骤**

1. 预览 `D:\AionUi\AionUi\docs\fork\BUGFIXES.md`；
2. 点击任意 `./ISSUES.md#bug-xxx` 或 `./other.md#section`；
3. 观察：不打开文件，弹上述提示。

**根因（代码事实）**

- `markdownUtils.ts:67-77` 的 `parseHashLocation` 只匹配 `#L(\d+)(-L\d+)?`；`splitHashLocation`（:79-95）对 `#bug-001` 返回 `hasInvalidHash: true`。
- `resolveLocalFileLinkReference`（:186-213）见 `hasInvalidHash` 直接返回 null；`classifyMarkdownLink`（:266-289）因此把 `./ISSUES.md#bug-001` 归为 `unresolved-relative`。
- 两个渲染面（`Markdown/index.tsx:237`、`MarkdownViewer.tsx:404`）对 `unresolved-relative` 统一弹 `preview.relativeLinkUnresolved`。文案说「无法确定其所在目录」与实际拒绝原因不符。
- `docs/fork/ISSUES.md` 用 `<a id="bug-001"></a>`（已由 sanitize allowlist 保留 `a[id]`）作为锚点，属标准 Markdown/HTML 用法。

**修复（`0f8e85eba`）**

- `markdownUtils.ts`：新增 `parseHashAnchor` / `parseHashTarget`；普通片段（非空、非 `L<数字>` 形式）解析为 `anchor`；`LocalFileLinkReference` 增加 `anchor`，`rawReference` 保留 `#anchor`；`#L10`/`#L10-L20` 路径不变，`#l10`/`#L10-l20` 仍按非法行号拒绝（保持既有回归断言）。
- 预览链路：`PreviewMetadata` 增加 `targetAnchor`；`useLocalFilePreview` 透传 `reference.anchor`；`PreviewPanel` 传给 `MarkdownPreview`；MarkdownViewer 渲染完成后按 `file_path#anchor` 只滚动一次（watched-file 重载不再把读者拽回锚点）。
- 文案：`preview.relativeLinkUnresolved` en-US / zh-CN 改为「当前文档或工作区之外的本地文件」，说明真实原因；两处 `defaultValue` 同步。
- 表格渲染结论：Markdown 表格单元格由 remark-gfm 正常解析内联链接（新增 `MarkdownView local file links > renders inline markdown links inside table cells` 单测），本次未改表格渲染；会话里看到的字面表格来自工具结果 `<pre>`，另立 BUG-108。

**验证（单测）**

- RED（修复前）：`7 failed | 64 passed`，含 `accepts plain hash anchors as local link targets`、`resolves document-relative links that carry a plain anchor`、`renders document-relative links with a plain anchor as local file controls`、`renders inline markdown links inside table cells`、`passes a plain anchor through to the preview metadata`、`scrolls to the anchor from a cross-file link after the document renders`、`does not scroll when no target anchor is requested`（后者因测试缺 Provider mock，实现过程中一并修正）。
- GREEN（修复后）：上述 5 个文件 `71 passed`；扩跑 markdown/preview 相关 `tests/unit/previews` 22 files `241 passed`，另有 9 个 markdown/preview 文件 `113 passed`；`bun x tsc --noEmit` exit 0；`bun run lint` exit 0（926 条既有 warning）；`node scripts/check-i18n.js` 通过（仅其它语种既有缺键 warning）。
- 真机未验：滚动位置与 smooth 行为、watched-file 重载不抢滚动、macOS/Linux 路径。

**复发判据**

- 预览点 `./x.md#anchor` 仍弹 `preview.relativeLinkUnresolved`；
- 文件已打开但未滚动到 `<a id="anchor">` / 同名标题（控制台无异常）；
- `#L10` 不再定位行，或 `#l10`/`#L10-l20` 被静默当作锚点接受。

**关联**

BUG-084（相对链接分类器与裸文件名）、BUG-035（同文档锚点滚动）、BUG-108（工具结果字面表格）。

<a id="bug-108"></a>

### BUG-108 会话内工具结果里的 Markdown 表格显示为字面文本

**现象**

- 用户实测截图：会话里的表格中，`[#bug-001](./ISSUES.md#bug-001)` 显示为字面 Markdown，不是可点链接。

**证据（2026-12-13 核对）**

- DB（`aionui-backend.db`）中 content 含 `| BUG-001 | … | 见 ISSUES [#bug-001](./ISSUES.md#bug-001) |` 的存量消息均为 `type=tool_call`（`Read` 工具结果），未发现同内容的 assistant `text` 消息。
- 前端 `MessageToolCall.tsx:139-143`：`normalized.output` 放在 `<pre className='tool-detail-content'>` 原样显示，表格与链接不参与 Markdown 渲染。
- assistant 文本消息走 `MarkdownView`（remark-gfm + sanitize），表格单元格内联链接可正常解析（新增 DOM 测试验证）。

**结论**

- 不是表格单元格渲染缺陷，也不是 sanitize 剥链接；是工具输出面板的「原始文本」展示。证据等级：代码事实 + DB 事实；「截图来自展开的工具结果」为推断（未见用户原图）。

**待决**

- 是否把工具输出改为 Markdown 渲染（影响任意工具输出：会产生可点链接、需评估 HTML 注入面与长输出性能），或只在 Read 结果上提供「以 Markdown 查看」入口。本次不改，另立本条目。

**关联**

BUG-103（工具结果图片）、BUG-107（锚点链接）、FEATURES「路径交互」。

## 二、已完成（fixed / verified / wontfix）

| ID      | 类型 | 标题                                            | 优先级 | 状态     | 证据 / 根因                                                                                               | 修复 / 结论                                    |
| ------- | ---- | ----------------------------------------------- | ------ | -------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| REQ-001 | 需求 | 纯本地 Local 模式运行，不依赖 AionPro 商业层    | P0     | verified | 开源构建的 aioncore 以 `--local` 启动；AionPro 身份层为闭源模块                                           | 已达成                                         |
| REQ-002 | 需求 | 构建与发版可自持                                | P0     | verified | 三仓 fork：AionUi / AionCore / aionrs；工具链在 `D:\AionUi\.tools`                                        | 已达成                                         |
| REQ-003 | 需求 | 禁用自动更新，避免被上游覆盖                    | P0     | verified | 主链路走 `static.aionui.com`（代码事实）                                                                  | `19b3cc8`+`8134f2f`                            |
| REQ-004 | 需求 | 更新检查与下载源指向自己 fork                   | P1     | verified | publish / updateBridge 指上游（代码事实）                                                                 | `d92957e`、`17f1f53`                           |
| REQ-006 | 需求 | 渠道启动失败可退避重试                          | P2     | verified | 原实现只恢复一次、失败不重试（代码事实）                                                                  | `38fe5e6` RestoreRetryPolicy                   |
| REQ-007 | 需求 | 运行实例与打包输出目录分离                      | P1     | verified | 打包脚本会删/杀运行目录（代码事实）                                                                       | `0fa2173` + 固定 `D:\AionUi\App`               |
| REQ-008 | 需求 | 项目文档可追溯（需求/Bug/更新记录）             | P2     | verified | —                                                                                                         | 本目录                                         |
| BUG-002 | 缺陷 | 渠道重启后不自恢复（AionPro）                   | 高     | wontfix  | AionPro 下 `startup_channel_owner_user_id` 必返 None 且无补触发；登录收养 owner 到 `user_xxx`（代码事实） | 转 Local 模式，根因不成立                      |
| BUG-003 | 缺陷 | Markdown `picture/source` srcSet 可加载本地文件 | 中     | fixed    | srcSet 不在 sanitize protocols 与 urlTransform（实测）                                                    | `a93e08d` 收紧白名单                           |
| BUG-004 | 缺陷 | integration 用例写死 macOS 路径导致 skip        | 中     | fixed    | 夹具写死 `/Users/zhoukai/...`（代码事实）                                                                 | `44ca6a0` 改临时目录                           |
| BUG-005 | 缺陷 | `test:contract` 空转假绿                        | 低     | fixed    | `tests/contract` 不存在，靠 `--passWithNoTests`（实测）                                                   | `44ca6a0` 删除脚本                             |
| BUG-006 | 缺陷 | 更新检查指向上游仓库                            | 中     | fixed    | `updateBridge.ts` `DEFAULT_REPO='iOfficeAI/AionUi'`（代码事实）                                           | `17f1f53` 改 technicas                         |
| BUG-007 | 缺陷 | 自动更新会下载官方版覆盖 fork                   | 高     | fixed    | 主链路走 `static.aionui.com`（代码事实）                                                                  | `19b3cc8`+`8134f2f`                            |
| BUG-008 | 缺陷 | 打包脚本会 taskkill 运行中的 AionUi             | 高     | fixed    | `build-with-builder.js` 删目录失败即杀进程（代码事实）                                                    | `0fa2173` 支持独立输出目录                     |
| BUG-009 | 缺陷 | 本机无 `bunx` 导致打包失败                      | 中     | fixed    | bun 1.4.2 无 bunx 可执行名（实测）                                                                        | `0fa2173` 改 `bun x`                           |
| BUG-010 | 缺陷 | 替换 v0.2.2+604 后提示「需要更新 AionUi」       | 高     | fixed    | 该版本仅支持迁移 43，数据库已到 44（实测）                                                                | 改 `maintain/v2.2.x`+PR604，sha256 `2f6b6d75…` |
| BUG-011 | 缺陷 | 队友回合被截断，长任务失败                      | 中     | fixed    | `acp.promptTimeout` 默认 300 秒，编译需 6–7 分钟（实测）                                                  | 调至 900 秒；`agentIdleTimeout` 15 分钟        |
| BUG-012 | 缺陷 | CLI 报 `unrecognized_model: deepseek-flash[1m]` | 低     | wontfix  | CLI 本地上下文标记，发送前剥离（实测）                                                                    | 无需修复；保留 `[1m]` 才有 1M 上下文判定       |

---

## 三、上游问题对照（2026-12-08）

来源：`doc-center` 报告 `2026-12-08-upstream-scan-unreleased-and-issues.md`（P5-65 侦察）。
本节的用途是回答一句：**上游反馈的问题里，我们中了哪些、做了哪些、还剩哪些、哪些不该做。** 所有「是否中招」只写已核实的结论，未核实的明确标注。

### A. 已修复并出包

| 上游项        | 问题                                      | 我们的处理                                               | 证据                                                 |
| ------------- | ----------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| AionCore #796 | 飞书事件 ACK 超时 → 平台重试 → 重复执行   | ACK 帧头全量保留原帧 headers + card 回调 data 返回 `{}`  | 出包 226be705 实测：卡片不再提示超时，事件只执行一次 |
| AionCore #737 | `cleanup_stale_snapshots` 从未被调用      | 启动 + 每小时清理，mtime + 活跃列表 + 跨进程锁三重保护   | 启动日志 `Snapshot cleanup finished`                 |
| AionCore #390 | `team_task_list` 输出 null 导致调用方挂起 | MCP 的 task_list/task_json/agent_json 全部改为 None 省略 | `d56b7d33` + `f5d6c0a3`，`aionui-team` 501 测试      |

### B. 明确中招、建议处理（按优先级）

| 上游项                       | 问题                                            | 影响面                                | 建议动作                                                | 状态                                                      |
| ---------------------------- | ----------------------------------------------- | ------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| aionrs #271                  | microcompact 每约 11 次工具调用清空早期工具结果 | aionrs 后端长任务重复执行、上下文烧尽 | 先核对 v0.2.11 源码确认行为，再决定升级 aionrs 或打补丁 | fixed（aionrs v0.2.13，microcompact 默认关闭）            |
| aionrs #273 / AionCore #1020 | SSE `data:{}`（无空格）被解析为 0 帧            | OpenAI 兼容网关报 stream ended        | 同上，需核对 framer 实现                                | fixed（aionrs v0.2.12，data: 无空格兼容）                 |
| aionrs #4                    | hook 命令注入、凭据明文落盘、write 路径穿越     | 安全，取决于本地是否启用相关能力      | 按 v0.2.11 源码逐条核对可利用性，不盲目照搬             | fixed（aionrs v0.2.16，hooks/审批/路径/凭据/skill hooks） |
| AionCore #907                | MentionId 为 null                               | 可能影响消息解析                      | 小改动，核实后可直接做                                  | fixed（mention id null 容错）                             |

### C. 需要设计或用户拍板

| 上游项               | 问题                                  | 冲突点                                                        | 建议                                   |
| -------------------- | ------------------------------------- | ------------------------------------------------------------- | -------------------------------------- |
| AionCore #603        | 授权前消息不重放                      | 与本地 24h event dedup + 消息 ID 持久化重叠，不能 cherry-pick | 先做逻辑比对，可能只需补一个分支       |
| #1038 / AionUi #4354 | context window 处理与 `/compact` 引导 | 与本地 60% 提示 + 75% 强制压缩策略冲突                        | 只借鉴思路，先出差异分析再定           |
| AionUi #2790         | 升级后 C 盘被占约 80G                 | 可能与 #737 同源，未复现                                      | 等 snapshot 清理上线后观察，不再单独修 |

### D. 未验证是否中招

AionUi #1090、#1507、#2775、#1209、#4388；AionCore #602、#1042、#3559；AionUi #3418。
处理方式：逐条读 issue 正文与本地代码，确认后再决定；确认不中招的移入 E 节。

### E. 已确认不中招 / 已修

AionUi #2929、AionCore #687、#469；BUG-021 对应的 #4186 本地已含。

---

### F. 安全核查结果（P5-77）

| ID      | 类型 | 标题                                                                             | 优先级 | 状态     | 证据                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 下一步                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------- | ---- | -------------------------------------------------------------------------------- | ------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BUG-032 | 缺陷 | aionrs 安全核查：项目级 hooks 可致任意命令执行、项目配置可关闭审批、CLI 凭据明文 | 高     | verified | **核查（P5-77，只读，aionrs v0.2.13 + AionCore 集成面）**：① hook 注入成立——`aion-agent/src/hooks.rs:169-190` 把 `TOOL_INPUT*` 放进变量、`:217-220` 字符串插值、`:260` 交给 shell；`config.rs:334-338` 读取会话 workspace 的 `.aionrs.toml`，其 hooks 在首次工具调用即执行（`orchestration.rs:158-171`），AionCore `agent.rs:194` 正是这么传的 → 打开带恶意配置的仓库即可在无审批下执行命令。② 路径穿越成立——Write/Edit 无 workspace 根校验（`write.rs:82-107`、`edit.rs:203`），项目级 `[tools] auto_approve=true` 可关闭审批（`config.rs` 合并规则），yolo/auto_edit 亦自动放行。③ 凭据明文——aionrs CLI 的 OAuth token 明文写 `auth.json`（`auth.rs:246-251`），无 0600；AionCore 自身 provider key 加密存储，不受影响。④ UTF-8 截断 panic 未发现可达路径。⑤ session id 非安全边界。 | 修法（按优先级）：1) 项目级 hooks 默认不执行、需显式信任，hook 变量改环境变量传递；2) AionCore 忽略项目级 auto_approve，审批只由宿主决定；3) Write/Edit 加 workspace 根校验；4) 凭据文件 0600。待用户拍板后执行。**2026-12-11 状态更新（P5-214）**：Cargo.toml / Cargo.lock / 构建产物三层一致为 aionrs v0.2.16（`7d1aabc`，产物内嵌 `checkouts/…/7d1aabc`）；三项修复 `3fd23e1`（hooks 信任门控）、`090a5a4`（Write/Edit 工作区约束）、`55f3e0f`（凭据权限）均为 v0.2.16 祖先。主项已验证；Spawn 子代理残余缺口另见 BUG-053 |

### G. 2026-12-12 全量 open issues 复核（745 条，深读 103 条）

口径：GitHub `state=open` 915 条（含 170 PR），真实 issue 745 条；深读 103 条（评论 ≥5 的 20 条、reactions ≥10 的 1 条、近 90 天创建且带 bug/feature 的 82 条，并集去重），其余 **642 条未逐条阅读**。完整报告见 doc-center `01-oa-dev/reports/2026-12-12-aionui-upstream-issues-analysis.md`；原始数据 `%TEMP%\aionui-upstream-issues\`。以下事实/推断标注沿用报告。

**A 类：已覆盖/不适用（8 条）**

| 上游#                                 | 结论           | 本地依据                                                                      |
| ------------------------------------- | -------------- | ----------------------------------------------------------------------------- |
| #3119 全局/默认 MCP 对所有会话生效    | 已覆盖（推断） | 上游维护者称 2.1.25 已实现；本地基线 2.2.2-fork.21 高于该版本，未逐项核对设置 |
| #4270 删除团队和会话                  | 部分覆盖       | REQ-019 已完成会话永久删除（`944504b3`/`e9221d0`）；团队删除未覆盖            |
| #4285 免登录/离线使用                 | 已覆盖         | REQ-001 纯 Local 模式                                                         |
| #4293 团队消息队列堆积                | 部分覆盖       | BUG-046（`9f4ce944`）已改为入队时机 steer；队列查看/合并/删除转 C 类          |
| #4340 文件 chip「在文件夹中显示」按钮 | 部分覆盖       | REQ-012（`05d42ac`）右键已可定位；独立按钮未做                                |
| #4341 行内绝对路径渲染为文件 chip     | 已覆盖         | REQ-012（`05d42ac`）+ REQ-017（`5a0f627`）                                    |
| #4387 官网安装包强制登录、离线不可用  | 不适用         | REQ-001：fork 构建不走 AionPro 登录                                           |
| #4401 无法登录（Google 网络错误）     | 不适用         | 同上，桌面链路不进入 AionPro 登录                                             |

**B 类：值得修复（29 条）**

已逐条入册 BUG-054–BUG-082；Top5：**#4359**（团队邮箱并发 database is locked）、**#4331**（微信文件当纯文本）、**#4362**（飞书 post/语音被丢）、**#4356**（团队忽略助手固定权限）、**#4296**（Windows claude.cmd 规则截断）。

**C 类：好建议（45 条，不逐条入册）**

索引见报告第二屏；其中与本项目 **REQ-029（团队模板化）** 直接相关的 5 条：**#4385** 复制现有团队、**#4261** 建团队/加成员时指定 Agent 与模型、**#4269** 创建后更换团队 Leader、**#4271** 团队内覆盖助手技能/MCP、**#4386** Lead 通过工具/CLI 远程切成员模型。

**D 类：不值得/不适用（21 条，一行索引）**

#407 Docker 部署咨询；#465 新版输入框已自动增高（推）；#485 上游仅承诺将修（承诺非证据）；#536 闭源私有包；#1646 fork 不发 Linux 包；#3260 旧网关已被 ACP 架构取代；#3881/#3886/#3933/#4384/#4396 AionPro 登录/配对链；#4258 无有效日志；#4262 预期提示行为；#4288 无实质内容；#4300/#4326/#4394 macOS 或旧系统；#4336 Windows 字体渲染细节；#4370 glibc 版本不满足；#4388 元问题/情绪表达；#4390 上游服务端问题。

补充：本地台账旧「上游问题对照」引用的 #3418、#4186、#4354 不在本次 745 条 open issue 中（事实），引用时需注明状态可能已变化。

## 明确不做

- 不复刻 AionPro 登录、云同步、CSRF/provisioning 等闭源能力。
- 不追上游新功能，只以「可用、可修」为目标。
- 不向公网上游推送；仅推 `technicas/*` fork。

## 讨论记录与澄清

### 2026-12-07 逐条澄清

| 条目    | 澄清内容                                                                                                                                                                                                                                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BUG-013 | 现象：AionUi 进程每次重启后（重启电脑/退出/更新），飞书渠道 `enabled=true` 但 `connected=false`，手机消息进不来，需手动关开开关。根因（AionPro）：`startup_channel_owner_user_id` 直接 `return None`，启动跳过恢复且无重试。现状：已切 Local + `38fe5e6` 退避重试，理论应自动恢复，**待实测重启验证**。与 BUG-002 同源，可合并跟踪 |
| REQ-009 | 机制：AI 给出**明确倾向性推荐**时，把该推荐内容以灰色占位显示在底部输入框；用户右键后实体化为可编辑文本，回车发送。**注意**：「有推荐」≠「只有一个选项」——候选 A/B/C 中明确推荐 B，就显示 B；只有无倾向、需用户自主判断时不显示。典型实例：AI 问「是否确认」→ 输入框灰色显示「是的」→ 右键实体化 → 回车                            |
| REQ-010 | 提示来自 CLI 版本白名单（2.1.287）；用户当前 2.1.337。验证标准由代码注释规定：必须 live e2e 通过，不接受"版本号看起来安全"。方案与代价见条目                                                                                                                                                                                       |
| REQ-011 | 当前只有「排队」一种行为（生成中发送的消息等本轮结束插入，不打断）。需求是让用户可选「立即发送/插话」与「排队」，默认排队                                                                                                                                                                                                          |
| BUG-014 | 生成中发「图片+文字」被拦，提示放草稿箱；纯文本可排队。两件事分开跟踪：一个是发送模式设置，一个是图片消息被拦截                                                                                                                                                                                                                    |
| REQ-012 | 指 AI 回复中出现的文件/目录路径（截图红框：报告路径、`docs/fork/`、安装包路径等）。要求两个动作：左键在右侧预览打开可预览文档；右键在资源管理器中打开。现状完全不可点击                                                                                                                                                            |

### 2026-12-08 MCP / REST 任务字段形状

| 条目  | 澄清内容                                                                                                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| P5-68 | MCP 的 `team_task_list`/`task_json`/`agent_json` 已改为 serde 序列化，`None` 字段省略（无 `null`）；REST/WS 的 `TeamTaskResponse`（`aionui-api-types/src/team.rs:762`）没有 `skip_serializing_if`，仍输出 `null`。两边暂时不一致，lead 决定先不动 REST，后续统一。 |

## 排期与批次

出包策略：**按模块分批并行推进，一批全部完成且测试通过后才出一次包**。不再「修一个小 bug 就打包」。

| 批次 | 条目                                       | 承担      | 状态        |
| ---- | ------------------------------------------ | --------- | ----------- |
| A    | BUG-022 资源管理器置前                     | Rust 后端 | 进行中      |
| A    | BUG-021 斜杠命令延迟（先侦察后修）         | 侦察集成  | 进行中      |
| A    | REQ-009 输入框灰色占位（先方案后实现）     | 前端维护  | 进行中      |
| B    | REQ-011 发送模式设置、REQ-014 并行视图列宽 | 前端维护  | 待 A 完成   |
| C    | REQ-016 投递回执机制、BUG-013 飞书自连接   | 待定      | 待 A/B 完成 |
| —    | BUG-020 Linux 单测（低优先级）             | 待定      | 未排期      |

批次完成后：单测/tsc/clippy 全绿 → 出包 → 人工验收 → 回填 MANUAL-TESTS。

## 可交互内容规则

AI 回复中的内容按下表决定是否可交互（左键 / 右键）：

| 内容类型                          | 示例                                    | 左键                        | 右键                 |
| --------------------------------- | --------------------------------------- | --------------------------- | -------------------- |
| Markdown 链接                     | `[文档](https://a.com)`                 | 现有行为（预览/内置浏览器） | 在默认浏览器打开     |
| 行内代码中的 http(s) URL          | `` `https://a.com/x` ``                 | 现有行为（预览/内置浏览器） | 在默认浏览器打开     |
| 文件/目录路径（绝对）             | `` `D:\repo\docs\x.md` ``               | 右侧预览                    | 在资源管理器中打开   |
| 文件/目录路径（相对，白名单前缀） | `` `docs/x.md` ``                       | 右侧预览（多基准解析）      | 在资源管理器中打开   |
| 裸文件名，能在工作区定位到        | `` `package.json` ``、`` `index.php` `` | 右侧预览                    | 在资源管理器中打开   |
| 裸文件名，定位不到                | `` `notfound.json` ``                   | 无                          | 无                   |
| 不支持预览的格式                  | `` `a.doc` ``、`` `b.heic` ``           | 无                          | 仅在资源管理器中打开 |
| 版本号 / 普通文本                 | `v2.2.2`、`open / fixing`               | 无                          | 无                   |
| 非 http(s) 协议                   | `vscode://…`、`file://…`、`javascript:` | 无（安全）                  | 无                   |

判定要点：

1. **URL 只要带 `http://` 或 `https://` 就视为「需要打开」，无论出现在 Markdown 链接还是行内代码里。**
2. **可预览的判定按现有预览能力**（`fileUtils.ts` 的 `FILE_EXTENSION_MAP`）：md/html/pdf/docx/pptx/xlsx/csv/图片/diff/代码类（默认 `code`，含 json/js/php/ts 等）都可点。
3. 只有 `unsupported` 列表（doc/xls/ppt/odt/ods/odp/docm/xlsm/pptm/heic）不给左键预览，但右键仍可在资源管理器中打开。
4. 裸文件名（无目录）需要先在候选基准里定位到实际文件；定位成功才可点，避免误触不存在的文件。
5. 版本号、状态值等非文件文本一律不做交互。
6. 非 http(s) 协议（`file:`、`vscode:`、`javascript:`）不提供任何点击能力。

## 记录规则

1. 新条目先建档再修，ID 递增；需求用 `REQ-`，缺陷用 `BUG-`。
2. 根因必须标注证据等级，推断不得写成结论。
3. 修复必须关联提交或产物指纹。
4. 条目转为 `fixed/verified/wontfix` 后，从「待处理」移到「已完成」。
5. 每次构建同步更新 [CHANGELOG.md](./CHANGELOG.md)。
