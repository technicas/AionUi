# Bug 库

状态：`open` / `fixing` / `fixed` / `verified` / `wontfix`
证据等级：**代码事实**（读过源码）/ **实测**（命令或运行结果）/ **推断**（未验证，需标注）

| ID | 标题 | 严重度 | 状态 | 根因（证据） | 修复 | 备注 |
|---|---|---|---|---|---|---|
| BUG-001 | 飞书卡片按钮（New Session）提示“目标回调服务超时未响应” | 高 | fixing | 长连接下 `card.action.trigger` 未被处理；ACK 回 `{"code":200}` 而非卡片响应体（代码事实：AionCore v0.2.2 `plugin.rs`） | 已合 PR #604；**ACK 仍超时**（会话已能创建），怀疑分帧导致 ACK 判定失败（推断） | 诊断日志 `LARK_DATA_FRAME_DIAG` 已加，待部署取数 |
| BUG-002 | 渠道重启后不自恢复（AionPro） | 高 | wontfix | AionPro 下 `startup_channel_owner_user_id` 必返 None 且登录后无补触发；首次登录还会把渠道行收养到 `user_xxx`（代码事实） | 转向 Local 模式，根因不成立 | Local 模式下 owner 为 `system_default_user` |
| BUG-003 | Markdown `picture/source` 的 srcSet 可加载本地文件 | 中 | fixed | `srcSet` 不在 sanitize protocols，也不在 react-markdown urlTransform（实测） | `a93e08d` 收紧白名单 | 无 XSS，仅本地图片旁路 |
| BUG-004 | integration 用例写死 macOS 路径导致 skip | 中 | fixed | 夹具写死 `/Users/zhoukai/...`（代码事实） | `44ca6a0` 改为临时目录 | 顺带修了空 provider 与规则目录布局 |
| BUG-005 | `test:contract` 空转假绿 | 低 | fixed | `tests/contract` 不存在，靠 `--passWithNoTests`（实测） | `44ca6a0` 删除脚本 | |
| BUG-006 | 更新检查指向上游仓库 | 中 | fixed | `updateBridge.ts` `DEFAULT_REPO='iOfficeAI/AionUi'`（代码事实） | `17f1f53` 改为 technicas | |
| BUG-007 | 自动更新会下载官方版覆盖 fork | 高 | fixed | 主链路走 `static.aionui.com`（代码事实） | `19b3cc8` + `8134f2f` 默认禁用 | `AIONUI_ENABLE_AUTO_UPDATE=1` 可恢复 |
| BUG-008 | 打包脚本会 taskkill 正在运行的 AionUi | 高 | fixed | `build-with-builder.js` 删除 `out/win-unpacked` 失败时杀进程（代码事实） | `0fa2173` 支持 `AIONUI_PACK_OUT_DIR` 独立输出 | 配合固定运行目录 `D:\AionUi\App` |
| BUG-009 | 本机无 `bunx`，打包失败 | 中 | fixed | bun 1.4.2 不提供 bunx 可执行名（实测） | `0fa2173` 改为 `bun x` | |
| BUG-010 | 替换 v0.2.2+604 后提示“需要更新 AionUi” | 高 | fixed | 该版本仅支持迁移 43，数据库已到 44（实测） | 改用 `maintain/v2.2.x` + PR604 | 产物 sha256 `2f6b6d75…` |
| BUG-011 | 队友回合被截断（长任务失败） | 中 | fixed | `acp.promptTimeout` 默认 300 秒，编译/打包需 6–7 分钟（实测） | 调至 900 秒；`agentIdleTimeout` → 15 分钟 | 设置存 `client_preferences` |
| BUG-012 | Claude CLI 报 `unrecognized_model: deepseek-flash[1m]` | 低 | wontfix | CLI 本地上下文标记，发送前剥离，不进 wire model（实测） | 无需修复 | 保留 `[1m]` 才有 1M 上下文判定 |

## 记录规则

1. 新 Bug 先建档再修，ID 递增。
2. 根因必须标注证据等级；推断不得写成结论。
3. 修复必须关联提交或产物指纹。
