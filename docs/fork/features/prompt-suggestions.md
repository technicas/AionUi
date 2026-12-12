# 输入建议（Prompt Suggestions / Ghost 建议）

关联：REQ-009（见 [ISSUES.md](../ISSUES.md#req-009)）；诊断笔记：doc-center `01-oa-dev/notes/2026-12-12-req009-team-prompt-blocks-suggestion.md`。代码事实截至本地 HEAD（2026-12-12 读取）。

## 1. 解决什么问题、用户如何感知

- claude 回合结束后，CLI 可预测用户下一句输入；桌面端把它作为**灰色占位（ghost）**显示在空输入框里。
- 用户感知：回复结束、输入框为空时，出现浅灰建议；按右方向键采纳为草稿（不会自动发送）。

## 2. 完整工作流程

1. **启动探测**：后端启动时对 claude 二进制做 `--help` 探测，确认支持 `--prompt-suggestions` 才注入参数（`crates/aionui-ai-agent/src/claude_flags.rs:56-95`，10 s 超时、按二进制缓存）。
2. **拼参**：`extra_args` 追加 `["--prompt-suggestions","true"]`（`crates/aionui-ai-agent/src/session_agent.rs:2611-2634` 附近；日志 `claude: prompt suggestions enabled`）。
3. **CLI 出帧**：回合 `result` 之后约 0.6–1.7 s 输出 `{"type":"prompt_suggestion","suggestion":...}`。
4. **解析**：`crates/aionui-session/src/adapter/claude.rs:328` 分发，`:337-357` 解析并做 ≤100 字符 / ≤12 词 / 非空校验；空或超限静默丢弃。
5. **转发**：pump 映射为 `AgentStreamEvent::ReplySuggestion`（`session_agent.rs:5443-5456`）；因帧在 terminal 之后，由 background watcher 以「out-of-turn」帧广播（`crates/aionui-conversation/src/background_stream.rs:291`），`msg_id`/`turn_id` 为空。
6. **前端**：`useAcpMessage.ts:510-515` 合并进消息列表（不改 turn 状态）；`SendBox/index.tsx:380-392` 读取；`replySuggestParser.ts:117-170` 过滤（同一会话、未被更新的用户消息覆盖）；`ReplySuggestPlaceholder`（`data-testid="sendbox-reply-suggest"`）渲染。

## 3. 配置项、默认值、优先级

| 配置                                   | 默认                              | 说明                                                                                                                                                  |
| -------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--prompt-suggestions`                 | 自动                              | 以 `--help` 探测为准；旧 CLI 不注入（`claude_flags.rs:56-95`）                                                                                        |
| `AIONUI_ASSISTANT_RULES_FIRST_MESSAGE` | 三态：未设置=自动                 | `1/true/yes/on` 强制把助手规则放首条用户消息；`0/false/no/off` 强制保持 `--append-system-prompt`（`crates/aionui-common/src/feature_flags.rs:24-71`） |
| 自动规则                               | Windows + `.cmd` shim 时开启      | `assistant_rules_first_message_decision`：未设置时 `is_windows && program.endswith(".cmd")`（`feature_flags.rs:48-71`）                               |
| 前端显示条件                           | 输入为空、非 loading、非 disabled | `SendBox/index.tsx:1752`                                                                                                                              |

## 4. 失败与降级路径

- CLI 不支持该参数 → 探测失败不注入（日志 warn），会话照常启动。
- CLI 未产出建议 → 正常结果，不报错、不重试（CLI 设计允许「无建议」）。
- 长 `--append-system-prompt`（助手规则/MCP 参数）会抑制 CLI 的建议 fork → 无帧；两条规避路径：把规则改为首条消息注入（Windows `.cmd` 自动，其他平台可用环境变量强制），或缩短规则。
- 帧到达时若已有新的用户回合在跑，watcher 会跳过（`background_stream.rs:274-277`，日志 `reply suggestion skipped: turn still active`）。
- 前端在用户发送下一条消息后不再显示旧建议（`replySuggestParser.ts` 的 `sawUserMessageAfter`）。

## 5. 可观测性（日志关键字）

- `claude: prompt suggestions enabled`（启动时，info）
- `reply suggestion projected` / `reply suggestion sent to stream` / `reply suggestion forwarded out of turn`（AionCore 58104736 起的二分 info 日志）
- `reply suggestion skipped: turn still active` / `reply suggestion dropped: consult turn`
- `session-pump: backend event ... event="ReplySuggestion"`（debug）
- 前端 DOM：`data-testid="sendbox-reply-suggest"`

## 6. 测试与验收

- 单测：`claude_flags` 的 `--help` 解析与缓存；`adapter/claude.rs:1728-1790` 的帧解析/超限用例；`session_agent.rs:9506-9536` 的映射用例；`feature_flags` 的三态/`.cmd` 判定用例。
- 人工验收：REQ-009 没有独立 MT 条目（MT-066/067 是助手规则，不是建议本身）；真机表现为「回复后空输入框出现 ghost」，诊断时可用 WS 帧 `type=reply_suggestion` 验证。

## 7. 代码地图

| 位置                                                                                      | 作用                            |
| ----------------------------------------------------------------------------------------- | ------------------------------- |
| `crates/aionui-ai-agent/src/claude_flags.rs:56-95`                                        | `--help` 探测与缓存             |
| `crates/aionui-common/src/feature_flags.rs:24-71`                                         | 首条注入三态与 Windows 自动规则 |
| `crates/aionui-ai-agent/src/session_agent.rs:2611-2634`                                   | 注入参数 / 规则走首条消息       |
| `crates/aionui-ai-agent/src/session_agent.rs:5443-5456`                                   | ReplySuggestion 映射            |
| `crates/aionui-session/src/adapter/claude.rs:328,337-357`                                 | 帧解析与校验                    |
| `crates/aionui-conversation/src/background_stream.rs:291`                                 | out-of-turn 转发                |
| `packages/desktop/src/renderer/pages/conversation/platforms/acp/useAcpMessage.ts:510-515` | 前端合并                        |
| `packages/desktop/src/renderer/components/chat/SendBox/index.tsx:380-392,1752`            | 读取与显示条件                  |
| `packages/desktop/src/renderer/utils/chat/replySuggestParser.ts:117-170`                  | 过滤逻辑                        |

## 8. 已知限制与未验证场景

- 前两轮通常没有建议（CLI 自身可空结果）；实测从第 3 轮起更常见，非硬性保证。
- 助手规则较长时会抑制建议（2026-12-12 实测；关闭规则或改用首条注入后恢复）。
- Windows `.cmd` 自动切到首条注入，但「规则首行截断」的真正修复依赖该路径；非 `.cmd` 启动器（如直接 exe）不自动开启。
- aionrs 后端无此能力（CLI 不同）。
- 团队会话复用同一链路（`TeamChatView → AcpChat → AcpSendBox → SendBox`），无团队专属分支。
