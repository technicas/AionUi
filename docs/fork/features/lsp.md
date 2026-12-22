# aionrs 配置化 LSP（REQ-054，MVP）

关联：REQ-054（见 [ISSUES.md](../ISSUES.md#req-054)）、P5-1017（评估）、P5-1059（aionrs 实施）；REQ-047/REQ-051（同属 aionrs 工具面）。**状态：fixed（待验证；aionrs `8946642`（24 文件 +2538/−13）随 v0.2.24 `4a2c515` 经 AionCore `3535aed2` 升级进包；`2.2.2-fork.64` 起包含，`2.2.2-fork.63` 及更早不含；仅单测/mock，未对真实 language server 实跑）**。

## 1. 触发与默认行为

- 用户级 `config.toml` 配置 `[lsp.<language>]`（`command`/`args`/`root`/`enable`，默认关）；项目级 `.aionrs.toml` 的 `[lsp.*]` 忽略并告警。
- 仅当存在 enabled 配置时注册 deferred Info 工具 `LSP`：`action` 取 `diagnostics|definition|references`，`file` + 可选 `line`/`character`（1-based line / UTF-16 character）。
- 按语言懒启动 stdio LSP 客户端（Content-Length 分帧、`initialize`/`initialized`、`didOpen`/`didChange` 全量同步、`publishDiagnostics` 按序列等待收集）；超时/崩溃经 aion-process containment 终止，下次调用重启。
- Write/Edit/ApplyPatch 成功后若文件语言已配置则附加 diagnostics 摘要（最多 10 条）；未配置 no-op。

## 2. 配置

- 字段（用户级 `config.toml`）：`[lsp.<language>]` `command`/`args`/`root`/`enable`（默认关）；键归一化、空/超长条目丢弃、args 有界；项目级忽略并告警。

## 3. 代码地图

| 层              | 位置                                                                                    | 说明                                   |
| --------------- | --------------------------------------------------------------------------------------- | -------------------------------------- |
| 配置            | `aionrs/crates/aion-config/src/{lsp.rs,config.rs}`（`8946642`）                         | `[lsp.<language>]` 解析/校验；仅用户级 |
| LSP 客户端/工具 | `aionrs/crates/aion-tools/src/lsp/{mod,server,framing,tool}.rs`                         | 懒启动连接/分帧/`LSP` 工具/超时与重启  |
| 接线            | `aionrs/crates/aion-agent/src/bootstrap.rs`、`docs/tools.md`、`docs/getting-started.md` | 编辑工具后诊断 + 文档                  |
| 测试补丁        | `aionrs/crates/aion-providers/src/provider_test.rs`（`d3a0527`）                        | 补 `Config::lsp` 字段                  |

## 4. 已知限制

- 不做内置语言服务器（依赖用户自装 `typescript-language-server`/`rust-analyzer` 等）。
- 工具动作仅三项；`hover`/`documentSymbol` 客户端能力暂未暴露为工具动作。
- 仅单测/mock；未对真实 language server 实跑；未真机；跨平台未验；无 UI 配置面板（仅 `config.toml`）。

## 5. 台账与关联

- ISSUES REQ-054；P5-1017 评估、P5-1059 实施；关联 REQ-047、REQ-051。
