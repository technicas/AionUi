# 需求与缺陷库

> **团队必读**：所有成员在开始任何 fork 维护工作前，先读本文件；新需求/缺陷一律先在此建档，再动手。
> 后续要做什么，从这里挑（优先「待处理」区）。

- 类型：`需求` / `缺陷`
- 状态：`open` / `fixing` / `fixed` / `verified` / `wontfix`
- 证据等级：**代码事实**（读过源码）/ **实测**（命令或运行结果）/ **推断**（未验证）

## 背景

上游 `iOfficeAI/AionUi` 自 v2.2.2（2026-09-09）起近 3 个月未发布安装包，源码已标注为 final discontinued build（见 `discontinuedBuild.ts`）。同期 AionCore 与 aionrs 也停止发版，仅剩零散的依赖版本提交。

因此本仓库转为自维护 fork。目标不是追上游新功能，而是：

1. **保证日常使用不中断**：渠道、模型、构建链路保持可用；
2. **修复自身实际遇到的问题**：以本表格为准，逐条记录、逐条验收；
3. **构建、发版、文档全部自持**：不依赖上游的 CDN、Release 或自动更新。

---

## 一、待处理（open / fixing）

| ID | 类型 | 标题 | 优先级 | 状态 | 证据 / 根因 | 下一步 |
|---|---|---|---|---|---|---|
| BUG-001 | 缺陷 | 飞书卡片按钮提示「目标回调服务超时未响应」 | 高 | open | 长连接下 `card.action.trigger` 未处理、ACK 错（代码事实）。实测（`LARK_DATA_FRAME_DIAG`）：卡片事件**未分帧**（sum=1,seq=0）、ACK 已正确选 `{}`、卡片为 1.0 结构，飞书仍判超时 | PR604 已合，会话可建、消息正常；下一步试 ACK `{"toast":{"type":"info","content":"…"}}` |
| REQ-005 | 需求 | 飞书长连接下支持卡片按钮（New Session 等） | P1 | fixing | 见 BUG-001 | 随 BUG-001 一起收 |
| BUG-022 | 缺陷 | 资源管理器复用窗口后只闪任务栏，不弹到前台 | 中 | fixed | 用户实测（4f2e4194）：MT-013 确认不再重复开窗，但资源管理器只在后台获得焦点，任务栏图标闪烁，窗口没有前置。根因（推断）：`SHOpenFolderAndSelectItems` 只发出激活意图，aioncore 是后台进程，受 Windows Foreground Lock 限制，无权限把窗口拉到前台 | 置前方案：① 调用前 `AllowSetForegroundWindow(ASFW_ANY)`；② 调后枚举 `IShellWindows` 取目标窗口 HWND，`ShowWindow(SW_RESTORE)` + `SetForegroundWindow`；③ 若仍被前台锁拦截，`AttachThreadInput` 附加到目标窗口线程后再 `SetForegroundWindow`。三条需实测哪条在当前环境有效。**AionCore 16f8fe40** 已实现：`IShellWindows::FindWindowSW` 取 HWND（最多重试 3 次）→ `ShowWindow(SW_RESTORE)` + `SetForegroundWindow` → 失败 `AttachThreadInput` 重试；全部失败只 warn。产物 sha256 `72c99e09…`。**但 Rust 侧不保证成功**（Win10/11 前台锁），确定性方案在 Electron：AionUi 窗口是前台进程，调用 `shell.showItemInFolder` 不受前台锁限制；前端解析后已是绝对路径，可走本地 IPC，后端保留 WebUI 回退。**方案已批准**：新增本地 provider `shell.reveal-in-folder-local`，主进程校验 `isAbsolute`+`existsSync` 后调 Electron `shell.showItemInFolder`；统一封装，Electron 走本地、WebUI 回退 HTTP。改动点：InlinePathCode、PreviewPanel(filePath 分支)、useUpdateNotificationController 两处。**残余**：PreviewPanel 的 `projectRef` 分支走后端 `fs.reveal`，需后端把绝对路径交给前端，单列后续。**已实现 `7a82962`**：新增本地 provider `shell.reveal-in-folder-local`（主进程 `isAbsolute`+`existsSync` 校验后调 Electron `shell.showItemInFolder`），renderer 统一封装 `revealPathInFolder`（Electron 本地 / WebUI HTTP，本地 false 不回退、异常才回退），切换 InlinePathCode、PreviewPanel(filePath)、更新通知两处；32+5 passed。**待出包实测**前台弹出与选中 |
| BUG-021 | 缺陷 | 会话运行中斜杠命令补全延迟数十秒 | 中 | fixing | 用户实测（760a87be）：执行 `/compact` 前两次输入 `/com` 均无补全，等待十几秒到半分钟后 `/compact` 才出现。**已排除** Agent 初始化延迟——当时会话已运行很久、上下文 70–80%，`available_commands_update` 不可能还没到 | **侦察结论（代码事实）**：命令来自 Agent 目录（ACP `available_commands_update` / claude `control_response{initialize}.commands`），本地 DB 已有 109 条含 compact；非懒加载、无周期刷新、非渲染阻塞。真实根因：**长会话 ≠ 进程存活**——空闲回收会重新 spawn，命令目录从空开始直到 initialize 推送（今日日志 Idle kill 29 次、runtime recovered 74 次）。空窗期菜单不渲染且 `SendBox:2040` 把 `loading` 硬编码 false。另两处缺陷：task 未建时 GET 404 被静默吞掉；`CatalogPreload` 不含 commands。修复：C 实时为空回退 DB 持久目录 + 预载 commands（Rust，治本）；B 空推送不覆盖 + 空 GET 重试（Rust，防御）；A 菜单加载态（前端）。**后端已实现 `dedafbd9`**：C1 `get_slash_commands` 实时空时返回 `catalog_preload.available_commands`；C2 `CatalogPreload` 解析持久 handshake 的 commands；C3 无活跃 task 返回 404 + `AGENT_NOT_READY` + `retryable:true`；B4 `translate.rs` 空更新不产事件，`acp_conn.rs`/`claude_conn.rs` 补 `!is_empty` 守卫。B5（空 GET 后强制重发）未做，理由：C1 已消除空窗且无重试入口。新增 4 条测试通过；产物 `71b1ae31…`。既有失败（terminal、cli_process flaky、conversation 2 条）与本次无关。**前端 A 已实现 `274e1b5`**：`useAcpMessage` 新增 `slashCommandsLoading`，首次拉取/`AGENT_NOT_READY` 保持加载并 2s 重试，推送或成功后切换；`SendBox` 传 `slash_commands_loading`，controller 加载时仍开菜单，菜单显示「命令加载中…」（13 语言）；36+51 passed。残余：Aionrs 的 `useSlashCommands` 未纳入。**补充修复 `314b6f7`+`433ee05`**：①空 200 不是最终结果——aioncore 在 runtime 就绪后会先返回 `200 + []` 约 2–4 秒才返回 109 条命令，现空 200 保持 loading 并 2s 重试（上限 10 次）；②会话复用同一组件实例时旧命令数组残留，现 conversation_id 变化先清空再进入加载。隔离 WebUI 实测：冷会话 0.3s 显示加载中+9 项，6s 后 117 项含 compact；切换路径恢复正确 |
| BUG-023 | 缺陷 | 飞书渠道重复投递：用户未发消息却收到重复内容 | 高 | open | 用户实测（4f2e4194）：飞书时不时收到重复消息。前序会话「新会话创建测试」（id 01f785f2，source=lark，绑定群 oc_0e1cfcad65b65eb293ccab762ee1da12）排查：日志 `logs/2026/12/07/2026-12-07.aioncore.log` 显示 22:55:42.047 与 22:55:42.071 连续两条 `aionui_channel::stream_relay`，内容长度均为 312 字；日志出现多行 `swallowing deferred duplicate terminal`；更早 17:02→18:02、18:02→19:08 的内容约每小时重放一次。推断（未验证）：stream_relay 去重不彻底，deferred duplicate terminal 未被完全吞掉；同一群下另有 821842ec、b294f28f 两个会话可能叠加 | 先查 `aionui_channel::stream_relay` 的去重键（turn_id/msg_id/terminal 标记）与 `deferred duplicate terminal` 的消费路径，定位为什么同 turn 的两条 relay 都发出；再查约 1 小时周期的重放来源（定时重试/恢复逻辑）。**根因已确认（代码事实）**：mid-turn 消息使同一 turn 被两个 relay 订阅——`message_service` 无论 `delivered_midturn` 都返回 `stream_rx`，orchestrator 再起一个 relay；两个 relay 都收到同一个 Finish。另：每小时重放源于 `LARK_EVENT_DEDUP_TTL` 仅 5 分钟，平台长延迟重试会重新分发。`AionCore 1c39745b` 修复：新增 `relay_subscription()`，mid-turn 不返回订阅；orchestrator 区分 mid-turn 与 task-missing 日志；TTL 改为 24 小时。新增 2 条单测，`aionui-channel` 242 passed。产物 `610457a5…`。**P5-29 重新定位并修复（`c8e1817a`+`9fe3d95e`+`0de2d058`）**：证据链显示同一条旧消息（text_len 90/6/99）跨数小时反复 dispatch，进程重启后仍重投——去重仅为内存 HashMap+TTL，重启即丢。① 迁移 045 `channel_processed_messages(platform,message_id)`，转发前 `INSERT OR IGNORE` 原子去重，7 天清理，DB 失败 fail-open；② 回滚 1c39745b 的 mid-turn 简化修复（会丢消息），改为 per-chat `RelayRegistry`，relay 存活则复用、结束则释放；③ dispatch 日志带 message_id。db 371 passed。产物 `47565db1…`。**不可逆**：库升至 45，部署后不能回退到上限 44 的旧版。**后续实测发现 ID 去重被绕过**：飞书重发旧消息时会生成新 message_id（01:08 收到「我没跟你说话…」内容与旧消息相同但 ID 全新，同 sender）。**P5-34**：补内容级去重 `(platform, sender_id, content_hash)` + 5 分钟窗口，仅纯文本，ID 先判内容后判，日志可区分。**用户决定：先观察，暂缓实现（P5-34 已中断）**，后续再处理。观察期只要有重复消息就记录时间点，日志已带 message_id 可回溯。**最终处置（用户选 B）**：内容去重实现已提交于 `167d2acc`，随后 `git revert` 为 `7fe1ea14`；迁移 046 已移除，AionCore HEAD 停在 revert 提交，数据库保持 45。aioncore bundle 重新编译为 `fed087866f782323dd8f1d7e2e668fbeadde9131e636dd431c79149d6efb6f7d`，产物验证 046=0、045=5。代码保留在历史提交中，后续可恢复。stash 已 drop |
| BUG-024 | 缺陷 | 团队并行视图设成 2/3/4/5 列后，超出部分没有横向滚动条 | 中 | fixed | 用户实测（90032914）：列数设置生效、列宽正确，但成员数多于所选列数时看不到后面的列，无法横向滚动。推断（未验证）：外层滚动容器 `overflow-x` 未生效或被 `overflow:hidden` 覆盖，或 flex 子项 `min-width:0` 导致收缩而非溢出 | 查 `TeamPage.tsx` 并行视图滚动容器的 overflow 设置与父级样式；确认 `flex: 0 0 N%` 子项不会收缩；补「成员数 > 列数时容器可横向滚动」的测试或说明只能出包目验 |
| BUG-025 | 缺陷 | 并行视图左切箭头动画方向错误 | 低 | verified | 用户实测（6451fa4d）：横向滚动可用、右切正常；左切时动画仍向右。相关：`TeamPage.tsx` 的 `scrollToPrev`/`scrollIntoNext` 走 `handleTabClick`，滚动依赖 `scrollIntoView({inline:'start'})` | 查目标已在视口内时 scrollIntoView 的行为、active 切换是否触发其他滚动、CSS direction/transform；左切应向左平滑移动。**P5-44 `a874144`**：抽出 scrollColumnIntoView 供点击/挂载/active effect 共用，移除 scrollIntoView；Playwright 实测 1467→489 左降。**新现象（c023f174）**：左右切都变成"闪一下/刷新"。**P5-46 `b61fe22`**：移除 handleTabClick/挂载 effect 的 opacity 闪烁；并定位到第二来源——激活列 SendBox `textarea.focus()` 原生把离屏输入框瞬间滚入，抢占 scrollBy smooth（实测无 scrollBy 调用、单帧跳变），改为 `focus({preventScroll:true})`。Playwright 复测右 978→1467 / 左 1467→978 各 49 个中间帧、opacity 恒 1、8/8 列未重挂载。**用户验收新问题**：每次方向切换后第一次点箭头无反应，第二次才滚——根因是箭头语义为「切换 active 列」而非「滚动一屏」，目标列已在视口内时 delta=0；改为滚动一屏语义。**修复 `75c049b`**：箭头改为 `scrollByPage`（±clientWidth*0.9，最小 240px），不再切换 active 列；标签点击仍走 handleTabClick 定位。实测首次右箭头 0→978（61 个中间值）、首次左箭头 978→0（69 个中间值）。**`75c049b`**：箭头按 clientWidth 90%（最小 240px）翻页且不再切 active；25813 实测首次右箭头 0→978（61 帧）、首次左箭头 978→0（69 帧），opacity 恒 1 |
| BUG-026 | 缺陷 | 会话菜单「永久删除」被截断，需滚动才能看到 | 低 | fixed | 用户实测（75abb1d9，截图）：会话行右键菜单展开后「永久删除」在底部被截断，出现滚动条。根因：`ConversationRow.tsx:353` `Dropdown position='br'` 固定向右下展开，会话行靠近窗口底部时菜单超出视口 | 改为自适应翻转（autoFitPosition 或按需切换 position），保证所有菜单项可见可点，不改变顺序。**P5-44 `a874144`**：除方向外，实测根因还有 Arco `.arco-dropdown-menu` 默认 `max-height:200px;overflow:auto`；已改为 `calc(100vh-48px)` + autoFitPosition。Playwright 500px 视口底部行菜单 226px 全可见、无内部滚动 |
| BUG-020 | 缺陷 | `cargo test -p aionui-shell` 在 Windows 上必有一条失败 | 低 | open | 实测：`linux_show_item_percent_encodes_spaces_in_uri` 失败，实际输出未编码的 `file:///home/user/My Downloads/...`。根因（代码事实）：测试写死 Linux 路径 `/home/user/...`，Windows 上 `Url::from_file_path` 判为相对路径而走 fallback，不做百分号编码。该测试 2026-08-19 上游引入（`1e20ab46`），`13b4d2a7` 中完全相同，与 BUG-018 改动无关 | 在测试里按 `cfg(unix)` 门控，或改用平台无关的临时绝对路径；不阻塞 Windows 交付 |
| BUG-018 | 缺陷 | 右键「在资源管理器中打开」重复触发会打开多个资源管理器窗口 | 中 | fixed | 根因（代码事实）：AionCore `shell.rs:35-37` Windows 分支执行 `explorer /select,<path>`，每次都是新进程，不复用已有窗口。用户期望：已有资源管理器窗口时复用并前置（Windows `SHOpenFolderAndSelectItems` 的行为） | `AionCore c00eb8ed`：Windows 分支改走 `SHParseDisplayName` + `SHOpenFolderAndSelectItems`（windows-sys 0.61，4 个 feature）；COM 初始化配对、`\\?\` 前缀剥离、失败回退 `explorer /select` 并记 warn。cargo clippy/fmt 通过，Windows 相关 7 条单测通过。**待出包实测**：同目录重复触发是否复用窗口；若用户开了「在单独的进程中打开文件夹窗口」仍多开，再补 `IShellWindows` 枚举+置前 |
| REQ-018 | 需求 | 产品改名为 AIDock（暂缓执行，先调研） | 中 | open | 已定名 **AIDock**（副标题 "All your AI agents, one dock"）。名称查重已完成：GitHub/npm/PyPI/crates 包名全空；AIDOCK 中国商标 61576244 已驳回销亡、当前无有效注册；同名风险为以色列异业公司 + 两个小 Chrome 扩展。**改名不能只改字符串**：当前用户数据在 `%APPDATA%\AionUi\aionui\`（1.2GB，主库 `aionui-backend.db`），Electron userData 跟随应用名，改名后新版会读 `%APPDATA%\AIDock`，不做迁移等于数据全丢。调研中（P5-27）：全量改名点、数据迁移方案、必须改/可以改/不要改三档清单、提交分批 **P5-27 结论**：userData 由 productName 决定，改名后会换目录。推荐首版**零搬迁**——在 `configureChromium.ts` 最先（任何 `app.getPath('userData')` 之前）对打包态 `app.setPath('userData', <旧 AionUi 目录>)`，数据原地可用；后续版本再做一次性 `renameSync`/`cpSync` 迁移。三档：**必须改** package.json name/productName、electron-builder productName/executableName/copyright、index.html、tray、About、manifest、i18n（928 处/71 key/13 语言）；**不要改** appId `com.aionui.app`、协议 `aionui://`、42 个 `AIONUI_*` 环境变量、DB/配置文件名、localStorage 前缀、aioncore 二进制名。分三批提交：①身份+数据安全（不含 executableName/appId）；②可执行文件与分发；③外部与美化。**未验证**：改 productName 后 NSIS 安装目录/升级行为、卸载注册表键是否完全由 appId 派生，需实测 |
| REQ-019 | 需求 | 会话支持删除（不只是归档） | 中 | fixed | 现状：无用会话只能归档，归档列表会越积越多。用户要求提供删除能力 | **已澄清**：① 物理彻底删除，不做软删除/回收站；② 删除前必须二次确认；③ 不支持批量；④ 连带清理 messages/artifacts/runtime 记录与该会话工作区临时目录；⑤ 渠道绑定需解除但不删渠道本身。**后端已存在**：`DELETE /api/conversations/{id}`（routes.rs:120/209-215 → service.rs:2577-2690），含归属校验、工作区自动清理与共享保护、`mark_deleting`、kill agent、级联删除（messages/artifacts/snapshots 均 CASCADE）、`assistant_sessions` SET NULL 解绑、广播。`944504b3` 补审计计数与测试（db 372 passed）。cron 绑定会话删除后会新建替代会话（不复活原 id），是否停 cron 另议。**前端 P5-42 已实现**：`e9221d0` 会话行菜单「永久删除」+ 二次确认（danger），调用既有 `ipcBridge.conversation.remove`；成功刷新列表，删除当前会话则跳上一会话/`/guid`；失败展示后端原因。13 语言文案已补。待出包目验 |
| BUG-013 | 缺陷 | 飞书渠道重启后不自动连接 | 中 | open **P5-39 结论**：当前代码 + Local + 含 38fe5e6 的构建下，重启能自动恢复（今日 7 次真实 boot 均 restore→Lark started）；「每次都失败」是旧构建（缺 38fe5e6）。Local 绕过 AionPro 的 None 分支（state.rs:745-747）。剩余两缺口：①恢复只重试 3 次约 7s，耗尽后无周期 reconcile、无网络恢复补触发；②Lark ws_loop 连续 10 次失败永久退出但不回写状态，manager 的 connected 只看内存实例 → 界面显示已连接实际收不到。**修复 P5-41**：60s 周期 reconcile（幂等、不覆盖用户手动关闭）+ ws 终态回写 error + 可选扩大重试 |
| REQ-009 | 需求 | AI 推荐建议以灰色占位显示在输入框，右键实体化后可直接回车发送 | 中 | open | 现状：用户需手动复制或打字「同意/同意A」，操作成本高 | 触发条件：AI 给出**明确的倾向性推荐**即显示——候选可以有多条（A/B/C），只要明确推荐其中一条就显示该条内容；**仅当无倾向、需用户自主判断时不显示**。右键实体化为可编辑文本，回车发送。**方案已定（结构化标记）**：约定隐藏块 `[REPLY_SUGGEST]短文本[/REPLY_SUGGEST]`；`[SKILL_SUGGEST]` 在本仓库已有成熟先例（`skillSuggestParser.ts` + `MessageText` 剥离）。阶段 1 前端解析/剥离/灰色占位/右键实体化（无标记时零行为变化）；阶段 2 AionCore 在 preset 组装处（`service.rs:1228-1245`）追加注入指令，逐 backend 验证。启发式解析判定为不可靠，不采用。**Claude Desktop 实现调研（ion-dist.asar）**：聊天中的建议回复由服务端推送 `server_notice` 消息，body 为 `{kind:"suggested_replies",root:<消息id>,answers:[...]}`，前端只认该结构；点击走 `prefillOnly:true` 仅预填输入框。清洗规则（`CUe`）：trim 非空、排除 `/` 与 `:` 开头、≤40 字符、NFC 去重、最多 5 条。我们无服务端生成层，故用模型标记产生同等结构，过滤规则照搬上述五条。**阶段 1 已提交 `7b11b0e`（23 files）**：`replySuggestParser` 解析/剥离（无标记原样返回）、`MessageText`/`getLastAssistantText`/`turnCopy` 统一剥离、SendBox 灰色只读占位 + 右键「转为输入」不自动发送、13 语言 i18n、58 passed。已知风险：占位层 `inset:0 + pointer-events:auto` 可能拦截拖拽上传或遮挡按钮，已让前端修正。**阶段 2 方案已定（P5-18 调研）**：Claude Code CLI 自带 `--prompt-suggestions`，回合结束后本地用当前会话模型生成 `prompt_suggestion` 消息（复用暖缓存、单轮、无工具；窗口失焦或缓存冷则跳过），不依赖 Anthropic 账号。AionCore 在 claude 启动参数加上该开关、流解析增加 `prompt_suggestion` 分支，前端直接复用已完成占位。`[REPLY_SUGGEST]` 标记仅作 aionrs/codex 的后续兜底。**P5-40 抓帧验证结论（claude 2.1.337 实测）**：支持，输出独立 NDJSON 帧 `{"type":"prompt_suggestion",...}`；但门槛高——单轮不出，需 assistant 消息≥2 且有暖缓存，第二轮起才生成；result 后 0.6–1.6s 出帧；无窗口/失焦照常生成；**deepseek 中转下 13 次请求仅 6 帧**，被丢弃的请求照样计费；单次成本约 cacheRead 14.8k + input 340–440 + output 30–140 tokens。接入需后端加参数（claude.rs:1068，须版本门控）+ 解析（claude.rs:297）+ 新 SessionEvent，且前端 parser 只认 `[REPLY_SUGGEST]` 标记、**必须同步改**。**决定：暂不实现**——成功率不足半、成本不低、前后端都要动，投入产出比差；阶段 1 的占位 UI 保留，将来若要接再评估 |
| REQ-010 | 需求 | 消除「已安装 claude 高于验证版本」的每次新会话提示 | 中 | blocked | 现状：本地 2.1.337，代码 `VERIFIED_CLAUDE_VERSION = "2.1.287"`（`cli_version.rs:39`），每次新会话提示。代码注释规定：提升该常量必须让 `live_ws_http_parity_e2e` 对真实 CLI 通过，不能只看版本号 | 方案：改常量→跑 `cargo test -p aionui-app --test live_ws_http_parity_e2e -- --ignored`→通过则提交并编译部署；不通过则回退并记录失败点。**2026-12-08 尝试结果**：实际 CLI 2.1.337；常量改 2.1.337 后跑 `live_ws_http_parity_e2e`，两次均无法得出结论——全量 14 用例后台跑满 30 分钟被系统终止且 stdout 管道缓冲为空；单跑门禁用例 11 分钟仍阻塞在 initialize/HTTP send 阶段（CPU 仅 3s）。按规则已回退常量到 2.1.287，未提交。**暂缓**：属测试可观测性/环境问题，非代码问题；建议先给 agent initialize 加超时再重试，不盲跑消耗额度 |
| REQ-011 | 需求 | 新增设置：消息立即发送（插话）还是排队 | 中 | fixed | 当前行为：AI 生成中可输入并发送，消息自动**排队**，等本轮结束再插入会话，不打断。现状只有排队，无选择 | 增加设置项：「立即发送（插话/打断）」或「排队」。默认保持排队，避免误打断。**侦察（代码事实）**：`supports_midturn_delivery` 静态判定 `matches!(backend,"claude"|"codex")`（`capability.rs:270-272`）；true = claude/codex，false = aionrs/antigravity/通用 ACP/未知。现状 claude/codex busy 时**已直接投递**，本需求默认排队会把它们改为先入队；选立即发送才恢复直接投递，不支持的 backend 提示并回退 enqueue。语义是「插入当前回合」，不是打断（真正打断只有团队模式 interrupt）。`fc538ab`：Settings → 系统新增「生成中发送消息」（键 `chat.sendMode`，默认 queue）；AcpSendBox/AionrsSendBox busy 分支按设置处理，立即+支持才直投，否则提示 `immediateUnsupported` 并 enqueue；13 语言；47 passed。**未出包，待人工验收** |
| BUG-014 | 缺陷 | AI 生成中发送「图片+文字」被拒，提示放到草稿箱 | 中 | fixed | 根因（代码事实）：ACP busy 分支 `!supportsMidturnDelivery && isBusy` 直接 toast+拒绝，不读附件（`AcpSendBox.tsx:445-455`）；用户看到提示说明当时 `supportsMidturnDelivery=false`（状态未 hydrate/滞后，推断） | `c3e8807`：busy 且不支持 midturn 时改为 `enqueue({input, files, sessions})`，附件随队列入库；补测试。`2713902` 收尾残留：上传中按 Enter 改为 i18n 提示（不再静默 return）、`AionrsSendBox` busy 改为 `enqueue` 并与 AcpSendBox 对齐；13 语言同步。**未出包，待人工验收** |
| BUG-015 | 缺陷 | 右键「在资源管理器中打开」只打开目录，未选中目标文件 | 中 | verified | 根因（代码事实）：AionCore `shell.rs` Windows 分支只传父目录给 explorer | `AionCore 13b4d2a7` 改用 `explorer /select,<绝对文件路径>`；用户实测（构建 2b85e6d7）：**资源管理器中已选中文件** |
| BUG-016 | 缺陷 | 不支持预览的格式，右键菜单文案与其他路径不一致 | 低 | verified | 用户实测（9dd5fd2d）：`.doc` 等 unsupported 文件右键显示「打开文件所在目录」 | `AionUi ece36f1`：zh-CN 统一为「在资源管理器中打开」；用户实测（2b85e6d7）右键行为正常 |
| REQ-014 | 需求 | 团队并行视图的列宽/列数控制 | 中 | fixed | 现状：各角色列宽固定，长内容被压缩，无法按需调整 | `64380bf`（方案 B）：设置 → 系统新增「一屏显示的角色数」2/3/4/5（默认 3，键 `team.parallelColumns`）；桌面并行视图按 `100/min(列数,成员数)%` 均分，成员多于列数时横向滚动；移动端/单聊/看板不变。13 语言同步，6 条新单测 + 团队 182 passed。**未出包，待人工验收** |
| REQ-017 | 需求 | 不支持预览的路径也应有可交互视觉提示 | 中 | verified | 用户建议：`.xls` 等 unsupported 路径左键无动作，但右键有菜单；当前没有下划线/手形光标，用户不知道可以右键 | `5a0f627`：样式条件改为 `canOpen \|\| canReveal`，unsupported 路径显示下划线与手形光标；`role`/`onClick` 仍只在 `canOpen` 时设置，左键行为不变。用户实测（760a87be）：下划线与手形正常，左键无动作、右键可用 |
| BUG-019 | 缺陷 | 粘贴图片后不发文字就无法发送 | 中 | verified | 用户实测（760a87be）：复制图片粘贴到输入框，发送按钮不可用/回车无反应；补一个字符「1」后才能发出。根因（代码事实）：`SendBox/index.tsx:1673` `hasDraftToSend = input.trim().length > 0 \|\| domSnippets.length > 0`，不含已上传附件；纯图片时 `hasDraftToSend=false`（`isSendActionDisabled` 与回车路径都受它门控） | `44ad4b8`：复用已有 `hasPendingAttachments`，新增 `canSubmitMessage = hasDraftToSend \|\| hasPendingAttachments`，发送按钮与空内容早退改用它；草稿按钮仍保持文本-only（队列要求非空文本）。单测新增 3 条，16+39 passed。用户实测（4f2e4194）：纯图片无文字发送成功，后端接受「空 input + files」。忙碌时纯图片入队仍受队列 emptyInput 规则限制（未处理） |
| REQ-015 | 需求 | URL 链接支持右键「在默认浏览器中打开」 | 中 | fixed | 现状：点击 URL 可能在右侧预览或内置浏览器打开；无法直接交给系统默认浏览器 | `a5ac39e`：新增 URL 识别与 `InlineUrlCode`，Markdown 链接同行右键「系统浏览器打开」；裸文件名定位、按预览能力放行一并完成。测试 112 + 64 passed。**运行时待人工验收（MT-007/008）** |
| REQ-016 | 缺陷 | 团队消息投递缺少「已受理」确认，Lead 被迫轮询 | 中 | fixed | 现状：`team_send_message` 只返回投递瞬间状态（queued/running、`active_turn_id`），不保证对方真的开始处理；任务板不会因投递自动流转；Lead 只能反复 `team_members`/查工作区，或在 prompt 里写「收到请回复」——那是用模型自觉补机制的洞，不可靠 | 机制层修复：① 任务投递时任务板自动 `pending → in_progress` 并记录 `started_at`；② 固定时限内对方回合未启动，向 Lead 推明确信号（未开始/被阻塞）；③ 对方回合结束自动回传结果并流转任务状态；④ Lead 不再需要轮询或在 prompt 中索要回执。**调研结论（代码事实）**：信号已存在（`event_loop.rs:193-195` 置 Working → `mark_started` `coordinator.rs:684-730` → 广播 `team.slotWorkChanged(running)`），前端已订阅消费（`ipcBridge.ts:2440-2449`、`useTeamRunView.ts:286-295`）；缺的是 Agent 面向通道——Lead 是 LLM，收不到 WS 事件，`send_message` 只返回投递瞬间快照；任务板 `create` 固定 pending 且消息不带 task_id，故无法自动 in_progress。**采纳 A+B**：A `send_message` 增加可选 `await_started_ms`（≤5s）返回 `started/active_turn_id/started_at_ms`；B 消息可带 `task_id`，`mark_started` 时自动置 in_progress 并复用 `team.taskChanged`。C（Lead 邮箱写受理通知）暂不加，避免空转。**已实现 `AionCore de747f02`**：`team_send_message` 新增 `await_started_ms`（0–5000，50ms 轮询至 Running，超时返回 `started=false` 不失败；广播不等待）与 `task_id`（经 lease/intent 进入批次，`start_task_if_pending` 幂等置 in_progress 并写 `started_at_ms`，复用 `team.taskChanged`；未知/跨团队忽略并 warn）。未传参时 JSON 与旧版一致。新增 7 条测试，`aionui-team` 496 passed。产物 `2123b235…` |
| REQ-012 | 需求 | 消息中的文件/目录路径可交互：左键预览、右键在资源管理器打开 | 中 | fixed | 注入点：MarkdownView 的 code 分支（`Markdown/index.tsx:91-97`、`CodeBlock.tsx:100-107`）。仅行内单行 code 识别 | `05d42ac`：`inlinePathDetection` 保守识别（绝对路径带扩展名/斜杠，相对路径限 docs/packages/scripts/resources/tests/src）；左键复用 `onLocalFileLink`，右键 `shell.showItemInFolder`；拒绝 URL/glob/traversal。测试 37 + 回归 78 passed。**正文裸露路径未覆盖（后续单列）** |
| REQ-013 | 需求 | 编辑 MD 文档后，已打开的预览面板自动刷新 | 中 | fixed | 根因：预览打开时一次性读取无重读；既有 fileStream 只覆盖后端写入，目录监听只标记 stale（`PreviewContext.tsx:584-614`、`useLocalFilePreview.ts:29-95`） | `6c5d38d`：project 文件复用目录信号 350ms 防抖重载；local/upload 新增主进程单文件监听（`fileWatchService`，refcount + 绝对路径校验，切换/关闭取消）。单测 280 passed。**Electron 运行时未实测，待出包人工验收** |

## 二、已完成（fixed / verified / wontfix）

| ID | 类型 | 标题 | 优先级 | 状态 | 证据 / 根因 | 修复 / 结论 |
|---|---|---|---|---|---|---|
| REQ-001 | 需求 | 纯本地 Local 模式运行，不依赖 AionPro 商业层 | P0 | verified | 开源构建的 aioncore 以 `--local` 启动；AionPro 身份层为闭源模块 | 已达成 |
| REQ-002 | 需求 | 构建与发版可自持 | P0 | verified | 三仓 fork：AionUi / AionCore / aionrs；工具链在 `D:\AionUi\.tools` | 已达成 |
| REQ-003 | 需求 | 禁用自动更新，避免被上游覆盖 | P0 | verified | 主链路走 `static.aionui.com`（代码事实） | `19b3cc8`+`8134f2f` |
| REQ-004 | 需求 | 更新检查与下载源指向自己 fork | P1 | verified | publish / updateBridge 指上游（代码事实） | `d92957e`、`17f1f53` |
| REQ-006 | 需求 | 渠道启动失败可退避重试 | P2 | verified | 原实现只恢复一次、失败不重试（代码事实） | `38fe5e6` RestoreRetryPolicy |
| REQ-007 | 需求 | 运行实例与打包输出目录分离 | P1 | verified | 打包脚本会删/杀运行目录（代码事实） | `0fa2173` + 固定 `D:\AionUi\App` |
| REQ-008 | 需求 | 项目文档可追溯（需求/Bug/更新记录） | P2 | verified | — | 本目录 |
| BUG-002 | 缺陷 | 渠道重启后不自恢复（AionPro） | 高 | wontfix | AionPro 下 `startup_channel_owner_user_id` 必返 None 且无补触发；登录收养 owner 到 `user_xxx`（代码事实） | 转 Local 模式，根因不成立 |
| BUG-003 | 缺陷 | Markdown `picture/source` srcSet 可加载本地文件 | 中 | fixed | srcSet 不在 sanitize protocols 与 urlTransform（实测） | `a93e08d` 收紧白名单 |
| BUG-004 | 缺陷 | integration 用例写死 macOS 路径导致 skip | 中 | fixed | 夹具写死 `/Users/zhoukai/...`（代码事实） | `44ca6a0` 改临时目录 |
| BUG-005 | 缺陷 | `test:contract` 空转假绿 | 低 | fixed | `tests/contract` 不存在，靠 `--passWithNoTests`（实测） | `44ca6a0` 删除脚本 |
| BUG-006 | 缺陷 | 更新检查指向上游仓库 | 中 | fixed | `updateBridge.ts` `DEFAULT_REPO='iOfficeAI/AionUi'`（代码事实） | `17f1f53` 改 technicas |
| BUG-007 | 缺陷 | 自动更新会下载官方版覆盖 fork | 高 | fixed | 主链路走 `static.aionui.com`（代码事实） | `19b3cc8`+`8134f2f` |
| BUG-008 | 缺陷 | 打包脚本会 taskkill 运行中的 AionUi | 高 | fixed | `build-with-builder.js` 删目录失败即杀进程（代码事实） | `0fa2173` 支持独立输出目录 |
| BUG-009 | 缺陷 | 本机无 `bunx` 导致打包失败 | 中 | fixed | bun 1.4.2 无 bunx 可执行名（实测） | `0fa2173` 改 `bun x` |
| BUG-010 | 缺陷 | 替换 v0.2.2+604 后提示「需要更新 AionUi」 | 高 | fixed | 该版本仅支持迁移 43，数据库已到 44（实测） | 改 `maintain/v2.2.x`+PR604，sha256 `2f6b6d75…` |
| BUG-011 | 缺陷 | 队友回合被截断，长任务失败 | 中 | fixed | `acp.promptTimeout` 默认 300 秒，编译需 6–7 分钟（实测） | 调至 900 秒；`agentIdleTimeout` 15 分钟 |
| BUG-012 | 缺陷 | CLI 报 `unrecognized_model: deepseek-flash[1m]` | 低 | wontfix | CLI 本地上下文标记，发送前剥离（实测） | 无需修复；保留 `[1m]` 才有 1M 上下文判定 |

---

## 明确不做

- 不复刻 AionPro 登录、云同步、CSRF/provisioning 等闭源能力。
- 不追上游新功能，只以「可用、可修」为目标。
- 不向公网上游推送；仅推 `technicas/*` fork。

## 讨论记录与澄清

### 2026-12-07 逐条澄清

| 条目 | 澄清内容 |
|---|---|
| BUG-013 | 现象：AionUi 进程每次重启后（重启电脑/退出/更新），飞书渠道 `enabled=true` 但 `connected=false`，手机消息进不来，需手动关开开关。根因（AionPro）：`startup_channel_owner_user_id` 直接 `return None`，启动跳过恢复且无重试。现状：已切 Local + `38fe5e6` 退避重试，理论应自动恢复，**待实测重启验证**。与 BUG-002 同源，可合并跟踪 |
| REQ-009 | 机制：AI 给出**明确倾向性推荐**时，把该推荐内容以灰色占位显示在底部输入框；用户右键后实体化为可编辑文本，回车发送。**注意**：「有推荐」≠「只有一个选项」——候选 A/B/C 中明确推荐 B，就显示 B；只有无倾向、需用户自主判断时不显示。典型实例：AI 问「是否确认」→ 输入框灰色显示「是的」→ 右键实体化 → 回车 |
| REQ-010 | 提示来自 CLI 版本白名单（2.1.287）；用户当前 2.1.337。验证标准由代码注释规定：必须 live e2e 通过，不接受"版本号看起来安全"。方案与代价见条目 |
| REQ-011 | 当前只有「排队」一种行为（生成中发送的消息等本轮结束插入，不打断）。需求是让用户可选「立即发送/插话」与「排队」，默认排队 |
| BUG-014 | 生成中发「图片+文字」被拦，提示放草稿箱；纯文本可排队。两件事分开跟踪：一个是发送模式设置，一个是图片消息被拦截 |
| REQ-012 | 指 AI 回复中出现的文件/目录路径（截图红框：报告路径、`docs/fork/`、安装包路径等）。要求两个动作：左键在右侧预览打开可预览文档；右键在资源管理器中打开。现状完全不可点击 |

## 排期与批次

出包策略：**按模块分批并行推进，一批全部完成且测试通过后才出一次包**。不再「修一个小 bug 就打包」。

| 批次 | 条目 | 承担 | 状态 |
|---|---|---|---|
| A | BUG-022 资源管理器置前 | Rust 后端 | 进行中 |
| A | BUG-021 斜杠命令延迟（先侦察后修） | 侦察集成 | 进行中 |
| A | REQ-009 输入框灰色占位（先方案后实现） | 前端维护 | 进行中 |
| B | REQ-011 发送模式设置、REQ-014 并行视图列宽 | 前端维护 | 待 A 完成 |
| C | REQ-016 投递回执机制、BUG-013 飞书自连接 | 待定 | 待 A/B 完成 |
| — | BUG-020 Linux 单测（低优先级） | 待定 | 未排期 |

批次完成后：单测/tsc/clippy 全绿 → 出包 → 人工验收 → 回填 MANUAL-TESTS。

## 可交互内容规则

AI 回复中的内容按下表决定是否可交互（左键 / 右键）：

| 内容类型 | 示例 | 左键 | 右键 |
|---|---|---|---|
| Markdown 链接 | `[文档](https://a.com)` | 现有行为（预览/内置浏览器） | 在默认浏览器打开 |
| 行内代码中的 http(s) URL | `` `https://a.com/x` `` | 现有行为（预览/内置浏览器） | 在默认浏览器打开 |
| 文件/目录路径（绝对） | `` `D:\repo\docs\x.md` `` | 右侧预览 | 在资源管理器中打开 |
| 文件/目录路径（相对，白名单前缀） | `` `docs/x.md` `` | 右侧预览（多基准解析） | 在资源管理器中打开 |
| 裸文件名，能在工作区定位到 | `` `package.json` ``、`` `index.php` `` | 右侧预览 | 在资源管理器中打开 |
| 裸文件名，定位不到 | `` `notfound.json` `` | 无 | 无 |
| 不支持预览的格式 | `` `a.doc` ``、`` `b.heic` `` | 无 | 仅在资源管理器中打开 |
| 版本号 / 普通文本 | `v2.2.2`、`open / fixing` | 无 | 无 |
| 非 http(s) 协议 | `vscode://…`、`file://…`、`javascript:` | 无（安全） | 无 |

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
