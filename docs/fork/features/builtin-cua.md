# 内置 CUA（Computer Use）MCP（REQ-052）

关联：REQ-052（见 [ISSUES.md](../ISSUES.md#req-052)）、REQ-032（内置 MCP）、REQ-051、MT-166。**状态：partial（AionUi `e30e48091` P5-1007 阶段 A + AionCore `1d1f5138` P5-1008 阶段 A；aionrs 保持 `v0.2.23`；`2.2.2-fork.63` 起包含，`2.2.2-fork.62` 及更早不含；待真机 MT-166；阶段 B 待做）**。

## 1. 触发与默认行为

- 设置页「工具」新增 CUA 卡片（默认关）：开关写 `tools.cuaEnabled` 并通过主进程 `cuaService.detect` IPC 展示 dsh 检测状态（已检测/版本过低/未安装/平台不支持；未安装提示 `npm install -g @deepseek-ai/dsh@0.3.0-rc.2`）；`McpManagement`/`ToolsModalContent` 列表隐藏内置 CUA 行。
- DB 行：`name=aionui-cua`、`builtin:false`、`transport={command:'node', args:[script], env:{DSH_CUA_CONSENT:'allow', DSH_HOME}}`；`runBackendMigrations` 以 `tools.cuaSeeded` 一次性种子（缺省 `enabled:false`，随 `tools.cuaEnabled`）；每次启动按开关同步行 `enabled`。
- 默认挂载：`common/config/cuaDefaultMount.ts` + `GuidPage.tsx` —— 开关开时对非 team 后端的新会话默认勾选 CUA；用户手动取消不抢回；助手 `defaults.mcps.mode=fixed` 跳过；老会话快照不变。
- wrapper：`packages/desktop/src/process/resources/builtinMcp/cuaEntry.ts` + `cua/launch.ts`（平台/版本/定位/清理纯逻辑）+ `cua/detect.ts`（fs 探测并读 `package.json` 版本）；`scripts/build-mcp-servers.js` 产出 `out/main/builtin-mcp-cua.js`；定位顺序 `AIONUI_DSH_BIN` → 全局 npm 路径等；本机 dsh ≥ `0.3.0-rc.2`（不随包，dsh 约 738MB 不随包分发）。
- AionCore 渠道拒绝（`1d1f5138`）：`aionui-common/src/constants.rs` 定义 `CUA_MCP_SERVER_NAME="aionui-cua"`、三工具名与 `is_cua_tool_name`/渠道判定；`manager/aionrs/embedded_tool_policy.rs` 渠道分支 deny 三 CUA 工具（桌面允许）；`aionui-conversation/src/service.rs` 渠道 `source` 传 `exclude_cua=true` 并在 `build_runtime_mcp_snapshot` 剔除 `aionui-cua`（team 刷新 false）；`session_context.rs` 渠道会话过滤。
- 审批：`capability/backend_protocol_sink.rs` 的 `build_confirmation` 对 CUA 工具去 `proceed_always`（仅 `proceed_once`/`cancel`；普通 MCP 保留三选项）；阶段 A 用 `DSH_CUA_CONSENT=allow` + 宿主逐次确认卡（aionrs 无 MCP elicitation）。
- `2.2.2-fork.63` 起包含；`2.2.2-fork.62` 及更早不含。

## 2. 配置

- 设置 `tools.cuaEnabled`（默认 false）；`tools.cuaSeeded` 一次性种子标记；开关切换写 DB 并同步 `aionui-cua` 行 `enabled`（失败回滚）。
- 环境变量：`AIONUI_DSH_BIN`（可选，指定 dsh 入口）、`DSH_HOME`（wrapper 传入）、`DSH_CUA_CONSENT=allow`（阶段 A wrapper env）。
- 无 YOLO 强制审批开关（阶段 B aionrs 改）；渠道禁用自动生效，无配置项；`agent-update` 仅会话级注入不落老会话快照。

## 3. 代码地图

| 层                    | 位置                                                                                                                                                                                                                                                                        | 说明                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| AionUi wrapper/探测   | `packages/desktop/src/process/resources/builtinMcp/cuaEntry.ts`、`cua/launch.ts`、`cua/detect.ts`、`scripts/build-mcp-servers.js`（`e30e48091`）                                                                                                                            | 定位/版本/平台检测与清理纯逻辑；产出 `out/main/builtin-mcp-cua.js`          |
| AionUi 种子/设置/挂载 | `tools.cuaSeeded`/`tools.cuaEnabled`、`ToolsModalContent`、`common/config/cuaDefaultMount.ts`、`GuidPage.tsx`、13 locale `settings.json` 10 键（`e30e48091`）                                                                                                               | CUA 卡片默认关；开关同步行 enabled；非 team 新会话默认勾选；助手 fixed 跳过 |
| AionCore 策略/常量    | `aionui-common/src/constants.rs`（CUA 工具名/渠道判定）、`aionui-ai-agent/src/manager/aionrs/embedded_tool_policy.rs`（渠道 deny 三工具）、`capability/backend_protocol_sink.rs`（CUA 确认无 always）（`1d1f5138`）                                                         | 桌面允许、渠道拒绝；CUA 确认仅 proceed_once/cancel                          |
| AionCore 会话快照     | `aionui-conversation/src/{service.rs,session_context.rs,runtime_state.rs,turn_orchestrator.rs,background_stream.rs}`（`1d1f5138`）                                                                                                                                          | 渠道会话 `exclude_cua=true`、快照剔除 `aionui-cua`、运行时状态传递          |
| 测试                  | `tests/unit/mcp/cua/{launch,detect}.test.ts`、`tests/unit/migration/cuaMigration.test.ts`、`tests/unit/guid/cuaDefaultMount.test.ts`、`tests/unit/settings/ToolsModalContentCua.dom.test.tsx`；AionCore 渠道 deny/桌面允许/CUA 确认无 always 单测（`e30e48091`/`1d1f5138`） | 7 测试文件 51 用例（工程师报告，未复跑）                                    |

## 4. 已知限制

- 不随包 dsh：依赖本机 dsh ≥ `0.3.0-rc.2`；未装/版本过低/平台不支持给提示；离线/许可/体积策略未决。
- 阶段 A `DSH_CUA_CONSENT=allow` + 宿主逐次确认卡（无 always）；aionrs 无 MCP elicitation。
- YOLO 下 CUA 无确认卡（阶段 B aionrs 改）；硬杀 wrapper 时孙进程清理依赖阶段 B containment。
- 多会话共享桌面无全局互斥；团队会话不默认挂载；老会话快照不变。
- 平台门控以 Win x64 为主（macOS 14+ 未验证；Linux 不支持口径待核）。
- 阶段 B 待做：elicitation 桥/YOLO 强制审批/进程硬杀 containment 等；未真机（MT-166 pending）。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-166（`2.2.2-fork.63` 起可验；pending）。
