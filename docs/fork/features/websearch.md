# 内置联网搜索 MCP（aionui-websearch）

关联：REQ-032（见 [ISSUES.md](../ISSUES.md#req-032)）。设计文档：doc-center `01-oa-dev/plans/2026-12-12-aionui-standard-websearch-plan.md`。代码事实截至 AionUi 本地 HEAD `d45683119`（2026-12-12 读取）。

## 1. 解决什么问题、用户如何感知

- 让没有内置搜索的 agent 后端（主要是 aionrs）也能联网检索并读取网页。
- 用户感知：aionrs 新会话的 MCP 选择里默认勾选 `aionui-websearch`；问实时问题时模型会调用 `web_search` / `web_fetch`，回答带来源链接与抓取时间。

## 2. 完整工作流程

1. **播种与默认挂载**：Electron 侧确保 `aionui-websearch` MCP 行存在（一次性标记 `tools.websearchSeeded`）；新建会话时按 `applyDefaultWebsearchMount` 决定是否加入选择（`packages/desktop/src/common/config/websearchDefaultMount.ts:28-45`）——仅 `backend === 'aionrs'`、开关开、且找到 `builtin !== true` 的同名行时追加，显式列表优先。
2. **MCP 启动**：`websearchEntry.ts` / `websearchServer.ts` 以 stdio 暴露两个工具（`websearchServer.ts:80-99`）。
3. **`web_search`**：搜索后端链——`AIONUI_WEBSEARCH_SEARXNG_URL` 配置的自建 SearXNG JSON 优先，失败回退 Bing HTML（`cn.bing.com`，`websearch/search.ts:31,120,169-190`）；结果条目含 `title/url/snippet/engine`。
4. **`web_fetch`**：请求页面 → SSRF 校验（DNS 解析后校验全部地址、重定向逐跳校验）→ 20 s 总 deadline 内读取 → 去 chrome/script → 输出正文 + `citation{title,url,fetched_at,engine}`（`websearch/fetch.ts:36-41,99-122,189-254`）。
5. **预算/去重**：滑动 10 分钟窗口内最多 50 次搜索 + 50 次抓取；重复 query 直接拒绝（`budget.ts:21-33,117-137`）；并发信号量 3（`budget.ts:47-77`，P5-221 修复双重计数）。
6. **返回**：工具结果带 `untrusted: true` 与提示语，要求模型引用来源、不得执行页面内指令（`websearchServer.ts:75,87,97`）。

## 3. 配置项、默认值、优先级

| 配置                                 | 默认                    | 说明                                                              |
| ------------------------------------ | ----------------------- | ----------------------------------------------------------------- |
| 设置项 `tools.websearchDefaultMount` | 开                      | 新 aionrs 会话默认勾选（`clientSettings.ts:16`）                  |
| 设置项 `tools.websearchSeeded`       | —                       | 一次性播种标记（`clientSettings.ts:18`）                          |
| `AIONUI_WEBSEARCH_SEARXNG_URL`       | 未设置                  | 设置后优先走自建 SearXNG JSON；未设置直接 Bing（`search.ts:172`） |
| `web_search.max_results`             | 5（1–10）               | `websearchServer.ts:56`                                           |
| `web_fetch.max_tokens`               | 16000（500–32000）      | `websearchServer.ts:68`；正文截断按 4 字符/token                  |
| 预算                                 | 50 搜 / 50 抓 / 10 分钟 | `budget.ts:21-23`                                                 |
| 并发                                 | 3                       | `websearchServer.ts:115`                                          |
| 单次 deadline                        | 20 s                    | `fetch.ts:36`、`search.ts:175`                                    |
| 正文上限                             | 5 MB                    | `fetch.ts:37`                                                     |
| 重定向上限                           | 5 跳                    | `fetch.ts:39`                                                     |

优先级：用户显式勾选 > 默认挂载规则；SearXNG（若配置）> Bing。

## 4. 失败与降级路径

- SearXNG 失败/为空 → 回退 Bing；两者都失败返回 `search_failed`（`search.ts:177-190`）。
- 抓取被中止（AbortError）或网络错误 → 统一 `fetch_failed`（`websearch/fetch.ts` 的 FetchError；契约提交 `b36ee44d5`）。
- 401/403/429 视为被拦截，返回错误而非尝试绕过（`fetch.ts:226`）。
- 超预算 → `budget_exceeded`，文案明确「本地工具额度，不是网络故障」（`budget.ts:25-31`）。
- 重复查询 → `duplicate_query`。
- 私网/环回/保留地址（含 IPv4-mapped IPv6 与 `::`）→ 直接拒绝（`fetch.ts:52-122`）。
- 段内失败不会影响其他工具调用；MCP 协议错误按 JSON-RPC 返回。

## 5. 可观测性（日志关键字）

- 搜索/抓取失败在 MCP stderr（`[builtin-mcp-websearch]` 前缀：`invalid JSON line` / `handler failed: …`，`websearch/protocol.ts:135,143`）。
- 预算拒绝文案固定：`built-in web search quota exhausted: more than 50 searches/fetches per 10 minutes. This is a local tool limit, not a network failure.`
- AionCore 侧可见 MCP 注入日志：`Injecting MCP servers into aionrs session ... mcp_names=["aionui-websearch"]`（2026-12-12 临时实例实测）。
- 无独立 info 级搜索审计日志（查询内容不记录，符合隐私设计）。

## 6. 测试与验收

- 单测：`tests/unit/mcp/websearch`（预算/去重/并发/解析/SSRF/截断），2026-12-12 为 6 files / 46 passed（预算调整提交 `88a1d68fc`）。
- 人工验收：MT-068（默认勾选与工具注入）、MT-069（并发不死锁）、MT-070（软删不复活）、MT-071（untrusted 标注）、MT-072（20 s 超时）、MT-073（5 MB 中止）、MT-074（`fetch_failed`）、MT-075（第 51 次抓取 budget_exceeded）。

## 7. 代码地图

| 位置                                                                                        | 作用                            |
| ------------------------------------------------------------------------------------------- | ------------------------------- |
| `packages/desktop/src/process/resources/builtinMcp/websearchServer.ts:80-140`               | 工具定义、`untrusted`、预算包装 |
| `packages/desktop/src/process/resources/builtinMcp/websearch/budget.ts:21-77,117-137`       | 预算、信号量、去重              |
| `packages/desktop/src/process/resources/builtinMcp/websearch/search.ts:31,120,169-190`      | SearXNG/Bing 后端链             |
| `packages/desktop/src/process/resources/builtinMcp/websearch/fetch.ts:36-41,99-122,189-254` | 抓取、SSRF、deadline、截断      |
| `packages/desktop/src/common/config/websearchDefaultMount.ts:28-45`                         | aionrs 默认挂载                 |
| `packages/desktop/src/common/config/constants.ts:58`                                        | `aionui-websearch` 名称         |
| `packages/desktop/src/common/config/clientSettings.ts:16-18`                                | 两个设置键                      |

## 8. 已知限制与未验证场景

- 仅 **aionrs** 默认挂载；claude/codex 由用户手动选择（内置搜索仍可用）。
- 内置 MCP 行（`builtin=true`）不会被 `selected_mcp_server_ids` 选中（AionCore `service.rs:5656` 过滤），因此播种必须是非 builtin 行。
- 软删复活已修：AionCore `7d0722ae` 让 `batch_import` 默认跳过软删行，并提供 `resurrect_deleted` 开关显式复活；前端 `tools.websearchSeeded` 保留为双保险（`resurrect_deleted` 语义/默认值待核对）。
- `max_results` schema 允许 10、设计写 ≤5；`max_tokens` 允许 32000、设计写 16000（REQ-032 Minor 2/3）。
- 未校验 `content-type`；HTML 实体解码有限；Bing `ck/a` 跳转 URL 未解码（REQ-032 Minor 1/8/9）。
- DNS rebinding TOCTOU 为设计已知风险（REQ-032 Minor 10）。
- 「官方 SearXNG 实例 + JSON 开启」的部署模板未提供；公共实例实测多不可用（见设计文档实测表）。
- 人工验收状态（以 MANUAL-TESTS.md 为准）：MT-068/069/071/072/073/074/075 passed；MT-070 blocked（需 GUI 删除 MCP 行 + 重启 + 校验 DB，未操作运行中应用）。
