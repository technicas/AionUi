# 内置 aionrs Read 图像/PDF 与 ApplyPatch 多文件补丁（REQ-047）

关联：REQ-047（见 [ISSUES.md](../ISSUES.md#req-047)）、MT-161。**状态：partial（aionrs `v0.2.23` `6b28450`（含 `86ccc51` 阶段 A）+ AionCore `fcb608c3`/`d2d818d9`（阶段 B 依赖升级 + 复核测试）+ `6eed40ab`（Phase 2 `file_changes` 映射，P5-1061）；AionUi 阶段 A/B 无本功能代码改动，Phase 2 文件变更卡 `651bd7b7b`（P5-1028）；Phase 2 未联调未真机、尚未进包；`2.2.2-fork.62` 起包含阶段 A/B，`2.2.2-fork.61` 及更早不含；待真机 MT-161）**。

## 1. 触发与默认行为

- 内置 aionrs 会话中：
  - **Read 图像**：`file_path` 为 `.jpg`/`.jpeg`/`.png`/`.gif`/`.webp` 时走图像读取（按扩展名路由；`image_loader` 再校验扩展名、magic 字节与 20 MB 上限），以 `ContentBlock::Image`（base64 data URL）经 `follow_up_blocks` 进入下一轮模型上下文；模型不支持图像输入时按 `requires_image_input_for` 明确拒绝；`ViewImage` 独立工具保留。
  - **Read PDF**：`.pdf` 走纯文本抽取（`pdf-extract 0.12.1`）：`pages`（1-based，如 `"1-3"`/`"1,4,7-9"`，默认前 5 页、单次最多 50 页）；文件 ≤50 MB；文本 ≤100,000 字符（超出截断提示）；无文本层/损坏/超限明确提示；`pdf-extract` 内部 panic 由 `catch_unwind` 捕获并转为错误结果。
  - **ApplyPatch**（新增工具）：结构化 JSON 多文件补丁，`operations` 支持 add/update/delete/move，最多 20 条操作、payload ≤200 KiB；`update`/`delete`/`move` 强制 Read-first（`FileStateCache` + mtime），`add` 禁止覆盖已存在文件；精确匹配复用 Edit 的 EOL 归一；路径边界沿用 workspace + `write_allow_paths`；两阶段（先全量校验后提交）+ 每文件 temp+rename 原子 + 失败尽力回滚并逐项报告；Edit 类（Plan Mode 自动隐藏），Default 走审批卡、AutoEdit 自动批。
  - `.ipynb` 不做（按普通文本/二进制处理）。
- AionCore：`fcb608c3` 升级 aionrs 依赖至 `v0.2.23`；`d2d818d9` 复核测试确认嵌入式注册 `ApplyPatch`/`Read` 且 `ToolPolicy` 放行；`follow_up_blocks` 在 aionrs 内部进 history，无需 AionCore 新事件；ApplyPatch 走既有 `tool_call`/审批路径。Phase 2（`6eed40ab`，P5-1061）：新增 `protocol/events/file_changes.rs` DTO 与 `capability/file_change_bridge.rs`，在 `BackendOutputSink` 把 aionrs `ApplyPatch`/`Write`/`Edit` 的结果文本（+ 调用起点缓存的 input）映射为 `file_changes` 摘要挂终端 `tool_call` 帧（`ToolCallEventData.file_changes`，additive、缺省省略不写 null）；`ToolGroupEntry.file_changes` 仅字段/serde/透传/测试，无生产写入方；仅覆盖 aionrs（claude CLI/ACP 的 Write/Edit 未映射）；无结构化摘要时返回 `None` 不出卡。
- AionUi：阶段 A/B 无产品代码改动，工具以既有工具步骤卡呈现；Phase 2 文件变更卡（`651bd7b7b`，P5-1028）新增 `common/chat/fileChanges.ts` 归一化与 `Messages/FileChangeCard.tsx`（读 `tool_call.content.file_changes`，兼容 `tool_group` item），未联调未真机。
- `2.2.2-fork.62` 起包含阶段 A/B；`2.2.2-fork.61` 及更早不含；Phase 2 为 fork.62 之后本地提交（AionUi `651bd7b7b`、AionCore `6eed40ab`），尚未进包。

## 2. 配置

无新增设置项/env/开关；写路径边界沿用 aionrs 用户级 `config.toml` `[tools] write_allow_paths`（项目级忽略）。

## 3. 代码地图

| 层                  | 位置                                                                                                                                                             | 说明                                                                              |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| aionrs 工具         | `crates/aion-tools/src/{image_loader.rs,read.rs,pdf.rs,apply_patch.rs}`、`Cargo.toml`/`Cargo.lock`（`pdf-extract 0.12.1`）、`crates/aion-agent/src/bootstrap.rs` | 图像/PDF 读取与 `ApplyPatch` 注册（`v0.2.23`，阶段 A `86ccc51`）                  |
| AionCore            | `Cargo.toml`/`Cargo.lock`（`fcb608c3`）、`manager/aionrs/embedded_tool_policy.rs`、`manager/aionrs/agent_test.rs`（`d2d818d9`）                                  | 依赖升级 + 注册/策略复核测试（阶段 B）                                            |
| AionUi              | 阶段 A/B 无代码改动；Phase 2 见下                                                                                                                                | 工具步骤卡既有路径（阶段 A/B）                                                    |
| AionCore（Phase 2） | `crates/aionui-ai-agent/src/protocol/events/{file_changes.rs,mod.rs,tool_call.rs}`、`capability/{file_change_bridge.rs,backend_output_sink.rs}`（`6eed40ab`）    | ApplyPatch/Write/Edit 结果映射为 `file_changes`，挂终端 `tool_call` 帧（P5-1061） |
| AionUi（Phase 2）   | `packages/desktop/src/common/chat/{fileChanges.ts,chatLib.ts}`、`packages/desktop/src/renderer/pages/conversation/Messages/FileChangeCard.tsx`（`651bd7b7b`）    | `file_changes` 归一化 + 文件变更卡渲染（P5-1028；未联调）                         |

## 4. 已知限制

- **PDF**：依赖 `pdf-extract 0.12.1`（可能 panic，已 `catch_unwind`）；抽取为同步阻塞调用；仅纯文本，无页图/`Document` 块；默认前 5 页、单次 ≤50 页、≤50 MB、≤100,000 字符。
- **ApplyPatch**：跨文件非事务（两阶段校验 + 提交失败尽力回滚，非原子事务）；`update` 为整文件精确替换，无逐行 patch 粒度；`add` 禁止覆盖；`update`/`delete`/`move` 强制 Read-first。
- **Read**：无 workspace 边界限制（与既有 Read 一致，可读任意绝对路径）；图像路由按扩展名判定（loader 再校验 magic/大小）；`.ipynb` 不做。
- **Phase 2 文件变更卡**：仅 aionrs 后端（`BackendOutputSink`）映射，claude CLI/ACP 的 Write/Edit 未映射；`tool_group` 侧无生产写入方；结果文本按 aionrs 源码格式解析（未在 aionrs 进程实跑采集样本；LSP 诊断追加可能改写首行未实测）；Edit 计数为 `line_diff_counts×occurrence` 近似；ApplyPatch 无前缀全局错误归首个操作（UX 取巧）；`binary`/`diff` 本期不产出；前后端未联调、未真机出卡；AionUi 不展示 ApplyPatch 专门 diff 卡。
- 未真机验证：MT-161（`2.2.2-fork.62` 起可验；pending）；Phase 2 文件变更卡未联调未真机。

## 5. 验收

见 `docs/fork/MANUAL-TESTS.md` MT-161（`2.2.2-fork.62` 起可验；pending）。
