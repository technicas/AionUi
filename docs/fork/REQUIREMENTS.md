# 需求库

## 背景

上游 `iOfficeAI/AionUi` 自 v2.2.2（2026-09-09）起近 3 个月未再发布安装包，源码已标注为 final discontinued build。为保持可用并修复自身遇到的问题，本仓库自维护 fork。

## 需求清单

| ID | 需求 | 优先级 | 状态 | 说明 |
|---|---|---|---|---|
| REQ-001 | 以纯本地 Local 模式运行，不依赖 AionPro 商业层 | P0 | 已达成 | 开源构建产物的 aioncore 以 `--local` 启动；AionPro 身份层为闭源私有模块 |
| REQ-002 | 构建与发版可自持 | P0 | 已达成 | 三仓 fork：AionUi / AionCore / aionrs；工具链自包含于 `D:\AionUi\.tools` |
| REQ-003 | 禁用自动更新，避免被上游版本覆盖 | P0 | 已达成 | `AIONUI_ENABLE_AUTO_UPDATE=1` 才启用；默认禁用 |
| REQ-004 | 更新检查与下载源指向自己的 fork | P1 | 已达成 | publish / prepare-aioncore / updateBridge 均已改 technicas |
| REQ-005 | 飞书渠道在长连接模式下支持卡片按钮（New Session 等） | P1 | 进行中 | 上游 PR #604 未合并；已基于 maintain+PR604 编译，ACK 仍超时中 |
| REQ-006 | 渠道在启动失败后可退避重试 | P2 | 已达成 | AionCore `RestoreRetryPolicy`，3 次指数退避 |
| REQ-007 | 运行实例与打包输出目录分离 | P1 | 已达成 | 运行 `D:\AionUi\App`；打包写 `out/` 或 `AIONUI_PACK_OUT_DIR` 指定目录 |
| REQ-008 | 项目文档可追溯（需求/Bug/更新记录） | P2 | 已达成 | 本目录三份文档 |

## 明确不做

- 不复刻 AionPro 登录、云同步、CSRF/provisioning 等闭源能力。
- 不追上游新功能，只以“可用、可修”为目标。
- 不向公网上游推送；仅推 `technicas/*` 私有/公开 fork。
