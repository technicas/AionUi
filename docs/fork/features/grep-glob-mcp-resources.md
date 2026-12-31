# 内置 aionrs Grep/Glob 参数扩展与 MCP resources 工具（REQ-051）

关联：REQ-051（见 [ISSUES.md](../ISSUES.md#req-051)）、REQ-032（MCP）、MT-165。**状态：partial（aionrs `v0.2.23` `6b28450`（含 `b973c78` 阶段 A）+ AionCore `fcb608c3`/`e9a5d2b9`（阶段 B 依赖升级 + 复核测试）；AionUi 无本功能代码改动（仅台账）；`2.2.2-fork.62` 起包含，`2.2.2-fork.61` 及更早不含；MT-165 局部通过）**；**`2.2.2-fork.64` 起含 P5-1026 `0631fb1`（v0.2.24 `4a2c515`）：运行期动态 `AddMcpServer` 也注册/刷新 resources 工具 + ToolSearch 刷新 + `resources/templates/list`；`2.2.2-fork.84` 起含 `2aa0ea3`（v0.2.35 `abb9bfb0f`）：单次 MCP 请求默认 5 分钟超时；`2.2.2-fork.83` 及更早不含**。

## 1. 触发与默认行为

- **Grep**（向后兼容，旧 4 参数不变）：新增 `output_mode`（`content` 默认 / `files_with_matches` / `count`）、`context`（0..=20 前后文行）、`multiline`（`rg -U`，`.` 跨行需 `(?s)`）、`head_limit`（缺省 250；`0` = 不限；正数 1..=1000）、`type`（`rg --type` 文件类型）；仍受 20,000 字符硬上限；clamp/截断附 `[note: ...]` / `[truncated: ...]` 提示；非法 `output_mode` 报错。
- **Glob**：新增 `hidden`（默认 `false`：跳过 `.` 开头路径段；`true` 包含——相对旧源码语义收窄）、`ignore`（排除 glob 数组，相对 root，仅排除不支持 `!` 取反）、`limit`（默认 100，1..=1000）；扫描上限 `SCAN_CAP=20,000`，在扫描结果内按 mtime 全局降序排序后截取 `limit`（修正旧实现「先截 100 再排序」），超限附截断提示；仍仅文件、空结果/非法模式文案不变。
- **MCP resources**（deferred、只读 Info 工具；存在 MCP server 时启动注册，`2.2.2-fork.64` 起运行期 JSON-stream `AddMcpServer` 声明 resources 能力时也注册/刷新）：
  - `ListMcpResources`：可按 `server` 过滤；逐 server 输出 `server | uri | name | mime_type | description`；不暴露 `skill://` 内部资源；输出上限 20,000 字符；逐 server 错误（不支持/失败/不存在）可诊断。
  - `ReadMcpResource`：`server` + `uri` + 可选 `max_chars`（1,000..=50,000，默认 20,000）；文本按上限截断；二进制仅回摘要（不回传 base64）；`skill://` 明确拒绝；无内容/协议错误可诊断。
  - 权限/审批：受 `ToolPolicy` 过滤；Default 模式审批卡、AutoEdit/Yolo 自动批；Plan Mode（Info）可用；渠道会话不 deny。
- **目录列举/批量读**：一期不做（目录列举由增强 `Glob` 覆盖；不新增 `ListDirectory`/批量 Read）。
- AionCore：`fcb608c3` 升级依赖 `v0.2.23`；`e9a5d2b9` 复核测试确认嵌入式策略放行 `Grep`/`Glob` 与两 MCP resources 工具。
- `2.2.2-fork.62` 起包含；`2.2.2-fork.61` 及更早不含。

## 2. 配置

无新增 UI 设置项/env；MCP resources 工具随 MCP server 连接自动注册（无 per-server opt-out；`2.2.2-fork.64` 起动态新增 server 也注册/刷新）；`2.2.2-fork.84` 起单个 server 可配 `request_timeout_ms`（缺省 300000 ms，`0` 禁用；动态 `AddMcpServer` 用默认值）。

## 3. 代码地图

| 层                              | 位置                                                                                                                                                                                                                                                                              | 说明                                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| aionrs Grep/Glob                | `crates/aion-tools/src/{grep.rs,glob.rs}`（`v0.2.23`，阶段 A `b973c78`）                                                                                                                                                                                                          | 新参数/截断/SCAN_CAP/全局排序                                                                 |
| aionrs MCP                      | `crates/aion-mcp/src/{resources_tools.rs,protocol.rs,manager.rs}`（新 `resources_tools.rs`）、`crates/aion-agent/src/bootstrap.rs`                                                                                                                                                | `ListMcpResources`/`ReadMcpResource`、`ResourceContent.blob`/`read_resource_content`、注册    |
| aionrs 动态注册/模板（fork.64） | `crates/aion-mcp/src/{manager.rs,protocol.rs,resources_tools.rs}`、`crates/aion-tools/src/registry.rs`、`crates/aion-agent/src/{bootstrap.rs,engine.rs}`、`crates/aion-cli/src/json_stream/{pre_message.rs,session.rs}`、`docs/{mcp.md,tools.md}`（`0631fb1`，v0.2.24 `4a2c515`） | 运行期 `AddMcpServer` 注册/刷新 resources 工具 + ToolSearch 刷新 + `resources/templates/list` |
| aionrs 请求超时（fork.84）      | `crates/aion-mcp/src/{manager.rs,transport/{sse.rs,stdio.rs,types.rs}}`、`crates/aion-config/src/config.rs`、`docs/mcp.md`（`2aa0ea3`，v0.2.35 `abb9bfb0f`）                                                                                                                      | `request_timeout_ms`：缺省 300s、`0` 禁用、`McpError::Timeout`                                |
| AionCore                        | `Cargo.toml`/`Cargo.lock`（`fcb608c3`）、`manager/aionrs/embedded_tool_policy.rs`、`agent_test.rs`（`e9a5d2b9`）                                                                                                                                                                  | 依赖升级 + 策略放行复核测试                                                                   |
| AionUi                          | 无代码改动                                                                                                                                                                                                                                                                        | 两新工具按普通工具步骤卡显示（raw name）                                                      |

## 4. 已知限制

- Grep 无 `rg` 时 fallback 为近似行为（`glob`/`context` 忽略并附 note；`multiline`/`type` 不支持）；`head_limit` 缺省 250、`0` 不限，但始终受 20,000 字符硬上限截断。
- Glob `hidden` 默认排除隐藏（相对旧源码语义收窄）；`ignore` 仅排除模式、不支持 `!` 取反、非 `.gitignore` 语义；`SCAN_CAP=20,000` 触达时提示结果可能不完整。
- MCP resources 工具启动时注册；**`2.2.2-fork.64` 起运行期动态 `AddMcpServer` 也注册/刷新（幂等）**；`ListMcpResources` 自 `2.2.2-fork.64` 起同时列资源与 `resources/templates/list` 模板（每 server ≤50 条，超出 `[<server>] templates truncated: N more not shown`；`-32601` 视为无模板，其它错 `[<server>] templates error: ...`）；无缓存；不暴露 `skill://`；per-server opt-out 与 resource 订阅不做；二进制只回摘要；**`2.2.2-fork.84` 起单次 MCP 请求默认 300000 ms 超时**（`[mcp.servers.<名>] request_timeout_ms` 改，`0` 禁用；超时报 `MCP request '<method>' on server '<name>' timed out after <ms>ms`；动态 server 用默认值）；Plan Mode 可用、渠道不 deny。
- 部分步骤已真机（MT-165 状态 partial：步骤 1/2/3 部分通过；其余待测）；模板列表/动态注册/请求超时未列为步骤。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-165（`2.2.2-fork.62` 起可验；状态 partial：步骤 1/2/3 部分通过，其余待测）。模板列表/动态注册/请求超时未列为 MT-165 步骤（是否补步骤待定）。
