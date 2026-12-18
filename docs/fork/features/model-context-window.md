# 自定义 provider 上下文窗口配置（REQ-041）

关联：REQ-041（见 [ISSUES.md](../ISSUES.md#req-041)）；状态：**已实施（P5-883，AionUi 前端本地提交，未 push；待用户预览/真机验收；fork.52 及更早不含；AionCore 侧 aionrs 阈值策略 P5-884 结论待补记）**。

## 1. 背景与问题

- 现象：自定义 provider（platform=custom「自定义」，如 `ba8eacba` / 模型 `deepseek-flash`）在 DB 中 `context_limit = NULL`；1M 上下文模型仍在约 167,000 tokens 触发 autocompact。
- 根因（Lead 已核实，只读 AionCore）：
  - `AionCore/crates/aionui-ai-agent/src/manager/aionrs/compact_window.rs:23` `apply_context_window` 只在 `provider.context_limit > 0` 时把真实窗口传给 aionrs；
  - `context_limit` 为 NULL 时 aionrs 用默认 `context_window = 200,000`，autocompact 阈值 `167,000`（= 200000 − 20000 output reserve − 13000 buffer）；
  - 前端 provider 新增/编辑表单没有「上下文窗口」输入项：字段已在 `providerApi.ts:31,52` 与 `storage.ts:539`（`IProvider.context_limit?: number`）存在，但 UI 未暴露。
- 用户决定：长期修（前端暴露 provider 级 `context_limit` 设置），不做临时改配置。

## 2. 触发与入口

- 设置 → 模型 → 添加模型平台（`AddPlatformModal`）/ 编辑模型平台（`EditModeModal`），表单新增「上下文窗口（tokens）」输入项（位于模型选择之后，所有平台均显示：该字段是 provider 级通用配置，AionCore 对所有 provider 统一消费）。
- 字段：`context_limit`（正整数，单位 tokens），可选；Arco `InputNumber`（`precision=0`、`step=1000`），占位 `settings.contextWindowPlaceholder`，下方说明 `settings.contextWindowTip`。

## 3. 校验规则

- 允许留空：留空 = 不设置（不发送该字段 / 新建时数据库保持 `NULL`，运行时继续沿用 aionrs 默认 200,000 窗口）。
- 填写时必须是 `1,000`–`10,000,000` 的整数（`CONTEXT_LIMIT_MIN` / `CONTEXT_LIMIT_MAX`，`common/utils/providerContextLimit.ts`）。Arco `InputNumber` 通过 `min`/`max` 把越界输入钳制到边界（实测输入 `500` → `1000`）；表单 validator 仍用 `parseContextLimitInput` 拦截非整数/越界值并提示 `settings.contextWindowRange`（控件钳制之外的兜底）。
- 编辑已有 provider 且原 `context_limit > 0` 时，不允许清空（提示 `settings.contextWindowClearUnsupported`）：见 §5 后端限制。

## 4. 保存与更新语义（重要）

- **创建**（`AddPlatformModal` → `createProvider`）：`withContextLimit(provider, values.context_limit)` —— 有效数字则写入 `context_limit`；留空则**删除该键**（不发送 `null`/`0`），AionCore `CreateProviderRequest.context_limit: Option<i64>` 为 None → DB 存 `NULL`。
- **更新**（`EditModeModal` → `ModelModalContent.persistPlatform` → `updateProvider({ id, ...body })`）：
  - 有效数字 → body 带 `context_limit: number`，后端部分更新为 `Some(值)`；
  - 留空（仅原值为空时允许）→ 删除该键、请求不携带 `context_limit`（**不发送 0/null**）；后端 `UpdateProviderRequest` 缺省字段为 None → 不修改（原值为 NULL 仍为 NULL）。
  - 回显：`EditModeModal` `form.setFieldsValue({...data})` 自动回填 `data.context_limit`。

## 5. 后端限制（已核实，只读 AionCore）

- `crates/aionui-api-types/src/provider.rs` `UpdateProviderRequest.context_limit: Option<i64>` 为单层 Option：JSON 缺省与显式 `null` 反序列化结果相同（None），无法表达「清除为 NULL」；
- `crates/aionui-system/src/provider.rs:101` 更新补丁为 `req.context_limit.map(Some)`，仅当请求带非空数值时更新（底层 repository `context_limit: Option<Option<i64>>` 本可清空，但 API 未暴露）；
- 因此当前版本编辑表单禁止清空已设置的 `context_limit`（校验提示）；如需恢复默认窗口，需要后端后续把更新请求改为可区分「缺省 vs null」或提供清除语义。新建 provider 留空仍为 NULL。

## 6. 实现落点

| 文件                                                                                         | 改动                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/desktop/src/common/utils/providerContextLimit.ts`（新）                            | `CONTEXT_LIMIT_MIN = 1000`、`CONTEXT_LIMIT_MAX = 10000000`、`parseContextLimitInput`（empty/valid/invalid）、`withContextLimit`（有效写入；空/非法删除键，绝不写 0/null）、`isBlockedContextLimitClear` |
| `packages/desktop/src/renderer/pages/settings/components/ProviderContextLimitItem.tsx`（新） | 共用 `Form.Item` + `InputNumber` + 校验规则 + `extra` 提示，复用 `settings.contextWindow*` 键                                                                                                           |
| `packages/desktop/src/renderer/pages/settings/components/AddPlatformModal.tsx`               | 模型选择后插入 `<ProviderContextLimitItem />`；提交 `provider` 经 `withContextLimit(provider, values.context_limit)`                                                                                    |
| `packages/desktop/src/renderer/pages/settings/components/EditModeModal.tsx`                  | 模型选择后插入 `<ProviderContextLimitItem existingValue={data?.context_limit} />`；提交 `updatedProvider` 经 `withContextLimit(updatedProvider, values.context_limit)`                                  |
| 13 locale `settings.json`                                                                    | 新增 5 个键：`settings.contextWindow` / `contextWindowPlaceholder` / `contextWindowTip` / `contextWindowRange` / `contextWindowClearUnsupported`                                                        |

其他 provider 入口已核实：创建/更新 provider 仅经 `ModelModalContent`（`persistPlatform`）调用 `createProvider` / `updateProvider`；`configMigration.ts` 的旧本地数据迁移已透传 `context_limit`（`:430`），不在本次范围。JSON/OneClick 导入不涉及表单字段。

## 7. 验收与验证

- 单测：`tests/unit/common-config/providerContextLimit.test.ts`（5 用例：解析/校验/`withContextLimit` create/update 语义/清除拦截）、`tests/unit/common-config/providerContextWindow.dom.test.tsx`（6 用例：AddPlatformModal 填 `1000000` 提交 `context_limit: 1000000`、留空省略键、越界 `500` 被控件钳制为 `1000`、EditModeModal 回显 `1000000` 并改值回传、原值空留空省略键、原值 >0 清空被校验拦截）。`bun x vitest run` 相关 4 文件 **35 passed**（含既有 `modelCapabilities`/`modelProviders` 回归）；`bun x tsc --noEmit` exit 0；oxlint 新文件 0 warnings/0 errors（改动文件仅余既有 `catch (error: any)` 告警，未引入）；`bun x oxfmt --check` 通过；`node scripts/check-i18n.js` passed；`bun run i18n:types` 已重建 `i18n-keys.d.ts`。
- 预览/真机：设置 → 模型 → 自定义 provider → 编辑 → 填 `1000000` → 保存 → 刷新后回显 `1000000`，接口/DB `context_limit = 1000000`；新建 provider 留空保存 → `context_limit` 保持 NULL；重置或非法值被拦截。AionCore 运行时阈值效果由 P5-884 结论补充。
- 关联：P5-883（AionUi 前端实现）、P5-884（AionCore aionrs 阈值策略评估，结论待补记）、`AionCore/crates/aionui-ai-agent/src/manager/aionrs/compact_window.rs:23`、`providerApi.ts:31,52`、`storage.ts:539`。
