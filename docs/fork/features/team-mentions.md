# 团队会话 `@@` 提及本团队成员（REQ-027 方案 A）

关联：ISSUES [REQ-027](../ISSUES.md#req-027)；设计 `D:\AionUi\design-drafts\p1691\design.md`（249 行，服务端）+ `D:\AionUi\design-drafts\p1692\design.md`（466 行，前端）；实现 AionCore `0b9b78f5`（P5-1701，8 文件 +854/−9，父 `4a849021`）+ AionUi `c135e1e52`（P5-1702，45 文件 +1131/−54，父 `287b03823`）；复核 P5-1710（`0b9b78f5`，服务端）PASS + P5-1709（`c135e1e52`，前端）PASS（均 P0=0/P1=0/P2=0/P3=6）；台账 CHANGELOG `## 2026-12-31` REQ-027 候选节（P5-1711）、MT-243（pending）。

> 状态：**fixed（待验证）**；fork.84 候选（未 push、未出包、未联调、未真机）。**独立复核 P5-1709（前端 `c135e1e52`）/ P5-1710（服务端 `0b9b78f5`）均 PASS（P0=0/P1=0/P2=0/P3=6）**；详 §6。

## 1. 触发与默认行为

- 团队会话（`isTeamConversation`）输入框键入 `@@` 弹出**本团队 roster** 成员菜单（仅本团队成员，不含其它会话；不调用 `sessionMention.list`）；普通单聊会话的 `@@` 仍为会话引用 lane（行为不变）。
- 总开关：`crossSessionEnabled`（既有模块级 store）：`canMentionSessions = crossSessionEnabled && (!isTeamConversation || roster 非空)`；关闭时团队 `@@` 不弹出（沿用既有 `CrossSessionDisabledBanner`）。
- 菜单项：成员名 + 副标题 `role · backend`（`Team Leader · claude` / `Teammate · aionrs` 等，复用既有角色词）；查询过滤为大小写不敏感、trim 子串，保持原序；排除当前会话；空态 `messages.atTeam.hint`（`Type to mention a team member` / zh-CN「输入以提及团队成员」）、无匹配 `messages.atTeam.empty`（`No team members found` /「未找到团队成员」）、`messages.atTeam.menuLabel`（`Team member mentions` /「团队成员提及」）；输入框占位提示 `conversation.sendbox.hintWithTeamMentions`（en-US `Type / for commands, @ for files, @@ for team members, ↑/↓ for history`；zh-CN「输入 / 唤起命令，@ 引用文件，@@ 提及团队成员，↑/↓ 切换历史消息」）。4 个新 i18n key ×13 locale（非 en/zh 待母语校对）。
- 发送：团队发送两条路径（`send_message` → Lead 与 `sendMessageToAgent` → teammate）把已选会话映射为 `mentions: slot_id[]`，发送前按当前活跃 roster 过滤已移除 slot；仅非空才带该字段（无值 wire shape 不变）；`interrupt` 不带；非团队会话零行为变化。

## 2. 服务端行为（AionCore `0b9b78f5`）

- 字段：`SendTeamMessageRequest` / `SendAgentMessageRequest` 新增 `#[serde(default)] pub mentions: Vec<String>`（slot_id 列表，additive；缺省/`[]` → 空；显式 `null` 反序列化失败 → 400，Lead 已接受）。
- 校验（`team_mentions.rs` `validate_mentions`）：`trim()` → 去重保序 → 原始输入长度上限 `MAX_TEAM_MENTIONS = 20`（去重前判）→ 逐个 slot_id 必须精确等于本团队当前 roster 成员（`scheduler.list_agents()`）；空串/未知/他团队/已移除/超限 → `TeamError::InvalidRequest` → HTTP 400（响应 `error_code="BAD_REQUEST"`：`routes.rs:70-76` → `ApiError::BadRequest` → `common/error.rs:145`；`InvalidRequest` 是 `TeamError` 变体名、非 HTTP error code），**原子失败**（不写 mailbox、不投影、不触发 run）。错误文案：`team mention slot_id must not be empty`、`at most 20 team mentions are allowed`、`invalid team mention slot_id: {slot}`。
- 注入（**投影 B**）：仅 `mailbox` 内容 + `steer` 内容追加 agent 可见块（`enqueue_user_message` 在 slash 命令识别之后、写 mailbox 之前；`try_steer_enqueued_message` 用同一 enriched 内容），**用户可见投影保持原文**（前端不解析新 marker、无 chip 回显）：
  - 块格式：`[[AION_TEAM_MENTIONS]]` + 首行提示（无 tab）+ 每个成员一行 `name<TAB>slot<TAB>role: lead|teammate` + `[[/AION_TEAM_MENTIONS]]`；成员 name 取自 roster（`\t`/`\r`/`\n` 单行化为空格），不取客户端输入。
  - 提示行：`The user mentioned these team members in this message. Deliver to them with the existing team_send_message tool (to: slot_id); this block alone sends nothing.`（**块本身不投递**；被提及成员不自动收件，由 agent 调既有 `team_send_message`）。
  - 与附件共存：正文含 `[[AION_FILES]]` 时块插在其**之前**（保持文件块为最后一节，避免破坏文件 chips 解析）；否则 `{content}\n\n{block}`。
  - **slash 命令**：原生 slash 命令消息**忽略 mentions、命令字节不变**（不注入块；`debug!` `team mentions ignored for native slash command`——debug 级默认 `info` 不落盘（`tracing_init.rs:49`），需 AionCore `--log-level debug`（`cli.rs:54`；Electron 是否透传未核实））；不阻断发送。
- 常量：`crates/aionui-common/src/constants.rs:18-19` `AIONUI_TEAM_MENTIONS_MARKER = "[[AION_TEAM_MENTIONS]]"`、`AIONUI_TEAM_MENTIONS_END_MARKER = "[[/AION_TEAM_MENTIONS]]"`。

## 3. 代码地图

- AionCore（`0b9b78f5`）：`crates/aionui-common/src/constants.rs:18-19`；`crates/aionui-api-types/src/team.rs:332,346`（+serde 测试 `:1831/:1848`）；`crates/aionui-team/src/team_mentions.rs`（`MAX_TEAM_MENTIONS :17`、`TEAM_MENTIONS_HINT :22-23`、`validate_mentions :44`、`build_team_mentions_block :79`、`insert_team_mentions_block :102`）；`crates/aionui-team/src/lib.rs`（`mod team_mentions;`）；`session.rs:1063/1073/1094/1101`（`send_message_with_mentions` / `send_message_to_agent_with_mentions`，旧方法委托 `&[]`）、`:1347-1448`（`enqueue_user_message` 校验/slash 识别/注入）、`:1504` steer；`service.rs:3144/3151/3175/3181`；`routes.rs:733/747`（`InvalidRequest` 既有映射 `:70-76` → `ApiError::BadRequest` → 400 / `error_code="BAD_REQUEST"`）；测试 `session_service_integration.rs:11843/:11909/:11967`。
- AionUi（`c135e1e52`）：`packages/desktop/src/common/types/team/teamTypes.ts:137,141`；`renderer/utils/chat/teamMention.ts`；`renderer/components/chat/SendBox/index.tsx:588-591,780-791,2116-2125`；`renderer/components/chat/AtSessionMenu/index.tsx:32,74-75`；`renderer/pages/team/hooks/TeamPermissionContext.tsx:22,28,107`；`renderer/pages/team/TeamPage.tsx:582,1044`；`renderer/pages/conversation/platforms/acp/AcpSendBox.tsx:134,304-306`、`aionrs/AionrsSendBox.tsx:148,315-317`；`common/adapter/ipcBridge.ts:2746-2758`；`renderer/pages/team/components/TeamChatView.tsx:34,169-201`；`renderer/services/i18n/{i18n-keys.d.ts,locales/*/conversation.json,locales/*/messages.json}`。

## 4. Lead 拍板（2026-12-31，已定）

① 投影 B（用户可见原文，前端零依赖）；② 非法 mention 拒绝 400，原子失败；显式 `null` 400 已接受；③ 上限 20；④ slash 命令忽略 mentions、照常执行；⑤ 持久 chip 回显本期不做；⑥ 字段名 `mentions`、`#[serde(default)] Vec<String>`（additive）；⑦ `@@` 团本 lane 复用 `crossSessionEnabled` 总开关；⑧ 两条发送路径带、interrupt 不带；`SessionMentionAction` 不改；⑨ 副标题 `role · backend`，不加实时状态；不改 MCP `team_send_message`；不触碰 `SenderIsTeam`/`TargetIsTeam`/targets。

## 5. 已知限制 / 未做

- 用户正文自带 `[[AION_TEAM_MENTIONS]]` 字样**不转义**（仅正文在前、后端块在末尾；agent 若据伪造块调 `team_send_message`，非法 slot 由既有工具拒绝，合法成员本就可被正常提及）。
- 被提及成员**不自动收件**：块只提示 agent 调 `team_send_message`；若 agent 不调，成员无感知（设计即如此）。
- 显式 `"mentions": null` → 400（缺省或 `[]` 才为空）。
- 持久 chip 回显不做（用户可见消息无任何提及标记）；跨会话投递（方案 C，绕过团队邮箱与治理）不做；只读上下文引用（方案 B，需新会话读取接口+数据隔离评审）不做；MCP `team_send_message` 不加 mentions；interrupt 不带 mentions。
- 非 en/zh 译文为草案，待母语校对；真实 `files` 附件 + mentions 的端到端未做集成测试（纯函数单测 + session 级含 `[[AION_FILES]]` 尾巴内容测试覆盖）；未与 AionUi 联调、未真机。
- 复核补充（P5-1709/P5-1710 P3，未改）：前端点消息上会话 chip 仍会调一次 `sessionMention.list`（`useMentionSessionFromMessage.ts:89` `available` 未在团队会话置 false；既有行为）；「中断并发送」不带 mentions 且静默丢已选（设计已知）；服务端正文自带伪 `\n\n[[AION_FILES]]\n` 时块插在首个 marker 前（非末尾；无安全越权）；400 错误消息回显 trim 后客户端 slot（无正文/姓名）；`mentions_count` 为去重后生效数。

## 6. 测试与复核

- 服务端（工程师实跑，`D:\AionUi\.build\tmp\p1701\report.md` 27 行）：`cargo test --offline -p aionui-team` 10 target 全 0 failed（721/1(4 ignored)/31(2 ignored)/13/51/19/12/178/21/0 passed；real 1m2.110s）；`-p aionui-api-types` 581+27+6=614 passed；clippy `-p aionui-team -p aionui-api-types --all-targets -- -D warnings` exit 0；`cargo fmt --all -- --check` exit 0。测试：`team_mentions.rs` 单测（空 noop/trim+去重保序/lead 角色/空+未知+他队+已移除拒绝/>20 拒绝/name 单行化/块字节/插在 `[[AION_FILES]]` 前）+ 2 serde + 3 集成（`:11843` mailbox 带块、投影原文、不直接投递给被提及成员；`:11909` to_agent 目标成员 mailbox；`:11967` 非法原子失败）。
- 前端（`c135e1e52`）：新增/扩展 6 测试文件（`tests/unit/chat/teamMention.test.ts`、`tests/unit/renderer/conversation/sendBoxTeamMention.dom.test.tsx`、`tests/unit/common-adapter/ipcBridgeTeam.test.ts`、`AcpSendBox.dom.test.tsx`、`AionrsSendBox.dom.test.tsx`、`tests/unit/renderer/team/TeamChatView.dom.test.tsx`）；独立复核 P5-1709 PASS（P0=0/P1=0/P2=0/P3=6；报告 114 行 sha256 `0e47b948…`；复跑 6 文件 93 passed (93) exit 0；tsc/check-i18n exit 0）；详见上条与 ISSUES #req-027。
- **独立复核（2026-12-31 回传；均 PASS（可接受））**：P5-1709（对象 AionUi `c135e1e52`，前端）P0=0/P1=0/P2=0/P3=6（`D:\AionUi\.build\tmp\p1709\report.md` 114 行 24,478 B sha256 `0e47b948…`；独立复跑 6 个测试文件 93 passed (93) exit 0；i18n 13 locale×4 key 与设计逐字节一致；tsc/check-i18n exit 0）；P5-1710（对象 AionCore `0b9b78f5`，服务端）P0=0/P1=0/P2=0/P3=6（`D:\AionUi\.build\tmp\p1710\report.md` 126 行 28,273 B sha256 `8c3194cd…`；独立复跑 `cargo test --offline -p aionui-team -p aionui-api-types` exit 0 wall 46s → 1661 passed / 0 failed / 6 ignored（aionui-team 1047 + api-types 614）；clippy 强制重查 61s exit 0；fmt exit 0）。复核 P3 记录（不阻断、未改代码）：复核 P3 六条（均不阻断、仅记录，未预写为已修）：前端（P5-1709）——P3-1 `AcpSendBox.tsx:498-501` 注释过时且中断发送静默丢已选 mentions（设计已知，`setSelectedSessions([])`）/`AionrsSendBox.handleInterruptSend` 同不带；P3-2 `activeMemberSlots.has` 过滤比设计字面更严（roster 空 → 不带字段，无功能风险）；P3-3 `mentionMembers` 来源 `useTeamTabs().assistants`（排序后/leader 首位）非设计字面 `team.assistants`；P3-4 `useMentionSessionFromMessage.ts:89` `available` 未在团队会话置 false（点消息 chip 仍会调一次 `sessionMention.list` 并提示失败；既有行为、设计 §7-5 可选未做）；P3-5 测试缺口 6 项（团队 lane 无显式 `not.toHaveBeenCalled`、`isTeamConversation` 守卫无测试、`onReachEnd` 不翻页无测试、Aionrs 无 drain→mentions 用例、TeamChatView teammate 无 mentions 未单独断言、Provider 默认 `[]`/引用稳定无测试）；P3-6 `?? []` 每次渲染新引用（无功能影响）。服务端（P5-1710）——P3-1 原子性边界（`validate_mentions` 在 `enqueue_user_message` 最前，但 service 入口之前既有 `ensure_session_inner`/`resume_autonomy_for_user_message`（仅 active_long_running && backoff>0 时写 autonomy state）等前置）；P3-2 正文自带伪 `\n\n[[AION_FILES]]\n` 时块插在首个 marker 前（非末尾；无安全越权，设计 §3.5 措辞有出入）；P3-3 上限检查先于空串检查（行为等价）；P3-4 测试缺口（steer 带块无测试、真实 files+mentions 端到端无测试等）；P3-5 400 错误消息回显客户端 slot（无正文/姓名）；P3-6 `mentions_count` 为去重后生效数。未核实：未起 HTTP 实测、未真机、未联调。

## 7. 未验证 / 真机

- MT-243（pending，`2.2.2-fork.84` 起可验）：团队 `@@` 菜单/副标题/过滤/空态、选人发送→用户气泡原文无 marker、被发送对象（Lead/该 teammate）的 mailbox/steer 副本含 `[[AION_TEAM_MENTIONS]]` 块并由其 `team_send_message` 投递给被提及成员（被提及成员不自动收件；块本身不投递）、非团队会话不变、`crossSessionEnabled` 关闭不可用、slash 命令忽略 mentions、非法 mentions 400/null 400。
- 未验证：跨仓联调（前端→AionCore Team API 真实 wire 往返）、真实模型收到块后是否照提示调用 `team_send_message`、被提及成员忙时 steer 的实际呈现、13 locale 母语校对、窄屏/RTL 下菜单布局。

## 8. 回滚

纯 additive：AionCore revert `0b9b78f5`（新增字段缺省为空，旧客户端不受影响；已写入的 mailbox 块仅文本提示无副作用）；AionUi revert `c135e1e52`（团队 `@@` 回到原禁用态）。无 DB 迁移。
