# 平台级 Worktree（REQ-053）

关联：REQ-053（见 [ISSUES.md](../ISSUES.md#req-053)）、P5-1084（契约评估/拍板 §5 #20）、P5-1058（前后端实施）、P5-1060（UI 稿）。**状态：partial（AionUi 前端 `1af9798d3` + AionCore 后端 `42db3bf5`；`2.2.2-fork.64` 起包含，`2.2.2-fork.63` 及更早不含；未联调/未真机）；C4 `583e29d5`（AionCore `fork87-wip`；`2.2.2-fork.84` 起包含，`2.2.2-fork.83` 及更早不含；复核 P5-1769 PASS（可接受）0/0/0/3）已修后端两条边界（workspace 绑定 realpath 优先回退词法 / `.worktrees` 悬空 symlink → `worktree_out_of_scope`），状态保持 partial（MT-168 待真机）**。

## 1. 触发与默认行为

- SourceControl 面板新增 worktree 区：新建（`CreateWorktreeModal`）/移除（`RemoveWorktreeModal`）；占用中的 worktree 不可移除（`aria-disabled`，tooltip 说明 current/in-use）。
- 创建成功跳转 Guid 并预填 worktree 路径：新 worktree 目录作为会话 workspace（`custom_workspace:true`），不切换当前会话 cwd；会话带 `extra.worktree` 元数据（会话芯片展示）。
- 能力门控：仅 `capabilities.worktree === true` 显示入口；port 缺失按 `worktree_unsupported` 拒绝。
- 删除/移除弹窗打开时（`ScmPanel.openRemoveWorktree`）触发一次 `scm/worktreeStatus`：成功后把 `{modified, untracked, dirty}` 不可变回写 store 的 `repo.worktree_status`（`projectId` 未变且 repo 仍在列表时），弹窗从实时 `view.repositories` 读取该 repo 并显示最新 dirty 警示；失败/旧后端/端口缺失时沿用列表自带 `worktree_status`（后端 remove 仍权威拒绝 dirty）。见 P5-1738。
- 创建成功后的仓库重发现（`rediscoverUntilPresent`，P5-1738）：立即一次 `rediscoverRepos()`，目标未出现按 `[400, 1200, 2500]`ms 重试（1+3 次，约 4.1s）；出现（`repo_id` 相等或 `root_path` 归一化 `\\`→`/`、去尾斜杠、全小写相等）/达上限/`cancel()`/项目切换即停并清定时器，两键都缺仅立即一次；`ScmPanel` 在 unmount、项目切换、再次创建、手动刷新时先 cancel；`handleWorktreeRemoved` 保持单次 rediscover。
- 列表重发现或 `repositoriesChanged` 推送移除已订阅仓库时，`applyRepositoriesChanged` 对原本已订阅的 removed 调 `port.unsubscribe`（`scm/unsubscribe`，仅已订阅者；removed∩added/changed 仍 removed 优先；未订阅/外项目帧不发）——P5-1738。
- 安全/校验（AionCore）：名称 1..64、`^[A-Za-z0-9][A-Za-z0-9._-]*$`、Windows 保留名拒绝；限定允许根内；git2 实现无 shell；primary 非 worktree；`.worktrees` canonical 防符号链接外逃；同名分支拒；失败回滚删分支与目录；remove 只按 `repo_id`；dirty（含 untracked）/in-use/locked 拒绝，`force` 不绕过占用与 locked。

## 2. 配置

- 无新增设置项。
- SCM WS 信封 `scm`：`scm/createWorktree` / `scm/removeWorktree` / `scm/worktreeStatus`（错误码 `-32050..-32053` + `data.reason`）。
- `POST /api/conversations` 新增可选 `project_id`（workspace 须在某 explorer root 内，否则 400 `workspace_outside_project`；未知/外项目 404；创建前校验不落孤儿行）。

## 3. 代码地图

| 层            | 位置                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 说明                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| AionUi 前端   | `SourceControl/worktreeUi/`（6 文件：`worktreeModel.ts`/`useScmWorktrees.ts` 等）、`ScmPanel.tsx`（`CreateWorktreeModal`/`RemoveWorktreeModal`）、`GuidPage.tsx` + `GuidWorktreeContextBanner.tsx`、`scmModel.ts`、`ipcBridge.ts`、13 locale（`1af9798d3`）；`scmStore.ts`/`ScmPanel.tsx`（`fetchWorktreeStatus` on-open 回写、`rediscoverUntilPresent`、removed `unsubscribe`；`366ed295d` P5-1738，`2.2.2-fork.84` 起包含，`2.2.2-fork.83` 及更早不含；未真机） | worktree 区/两弹窗/Guid 会话流/会话芯片；+6951/−117；P5-1738 +719/−17 含测试 |
| AionCore 后端 | `crates/aionui-project/src/scm/{actor.rs,git_provider.rs,error.rs,wire.rs,runtime.rs,types.rs}`、`crates/aionui-api-types/src/conversation.rs`、`crates/aionui-conversation/src/service.rs`、`crates/aionui-db/src/repository/{conversation.rs,sqlite_conversation.rs}`、`crates/aionui-app/src/router/{scm_monitor.rs,routes.rs}`（`42db3bf5`）                                                                                                                  | WS 方法 + git2 实现 + 错误映射 + 会话绑定；+2217/−43                         |

## 4. 已知限制

- 未联调、未真机、未在 Linux/macOS 实跑；不做会话内 Enter/Exit（不改 aionrs 工具面）。
- 分支名=worktree 名；remove 保留分支（`branch_kept`）；from_ref 缺省 primary HEAD（unborn → `worktree_invalid_ref`）；一期无 detached。
- `listRepositories` 附带 `worktree_status`（扫描成本）；`worktree_locked` 前端未单列（按 -32053 fallback）。
- 悬空 symlink 返回 `worktree_operation_failed` 而非 `worktree_out_of_scope`；词法 canonical 绑定 → **已由 C4 `583e29d5`（AionCore `fork87-wip`；`2.2.2-fork.84` 起包含，`2.2.2-fork.83` 及更早不含；复核 P5-1769 PASS（可接受）0/0/0/3，报告 `.build/tmp/p1769/report.md` 58 行 18,114 B sha256 `3c6977b6…`）修复**：A=`match_workspace_in_project` 两侧 `std::fs::canonicalize` 成功才用 realpath（`IGNORE_PATH_CASING` 折叠）、否则回退词法；B=`.worktrees` 悬空 symlink → `worktree_out_of_scope`。**未核实：unix-only 端到端测试本机 Windows 未编译未运行（unix 行为为代码推演 + helper/Windows 回归佐证）；Windows junction 未实测（悬空 junction 仍走旧 `OperationFailed`，非更糟）**；P3×3 仅记录不修（`service_test.rs:5-6` 注释误称 `aionui-conversation` 有 unix symlink 测试实际无；junction 未测；unix-only 未运行）；其余已知限制维持（Windows 占用文件 prune 失败路径未构造样本）。
- P5-1738（`2.2.2-fork.84` 起包含，`2.2.2-fork.83` 及更早不含；未真机）：antigravity 文案**不做**（设计原意不可考，无行为缺陷证据；0 新 i18n key）；`rediscoverUntilPresent` 路径匹配含全小写归一化——POSIX 大小写敏感文件系统上仅大小写不同的路径可能提前停止重试（只减少重试机会，不影响已执行的 rediscover 正确性）；`root_path` 缺失且 create 结果无 `worktree.repo_id` 时只做一次立即 rediscover 不重试；on-open `scm/worktreeStatus` 为打开移除弹窗时的一次额外 WS 往返，返回前/失败时弹窗显示列表自带 `worktree_status`；未改 `RemoveWorktreeModal.tsx`/`useScmWorktrees.ts`/13 locale/AionCore；真实 `scm/worktreeStatus` 时延与 `listRepositories` 滞后窗口未实测。

## 5. 台账与关联

- ISSUES REQ-053；P5-1017 评估、P5-1084 契约评估/拍板、P5-1058 实施、P5-1060 UI 稿；后续可关联 REQ-049 子代理 isolation。
