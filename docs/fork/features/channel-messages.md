# 渠道消息（Channel Messages）

关联：REQ-028（分条推送）、BUG-023（重复投递）、BUG-040/BUG-047（回推丢失），以及上游入册的 BUG-055（微信文件）、BUG-056（飞书 post/语音）。代码事实截至本地 HEAD（2026-12-12 读取；2026-12-21 更新 BUG-087 微信出站 `45273a87`）。

## 1. 解决什么问题、用户如何感知

- 把桌面会话的回复投递到 IM 渠道（飞书/微信等），并把 IM 入站消息转成会话输入。
- 用户感知：默认一轮回复合并为一条 IM 消息；开启 `AIONUI_CHANNEL_SEGMENTED_DELIVERY` 后，每个 app 文本气泡对应一条消息。

## 2. 完整工作流程

1. **入站**：渠道插件把平台消息归一化为文本/附件（lark `plugin.rs:860-930`；weixin `plugin.rs:150-170`），写入会话用户消息并触发回合。
2. **回合执行**：普通会话运行时；CLI-initiated（orphan）回合由 `background_stream` 接管并挂投递出口（BUG-047 修复）。
3. **出站分段**：回合结束时 `build_channel_segments`（`crates/aionui-conversation/src/stream_relay.rs:165-223`）按「已闭合文本气泡」切段：
   - 开关关 / 中间件改写过文本 / 气泡 ≤1 / 拼接不等于整轮文本 → 合并为单段；
   - 超过上限（8）→ 尾部气泡并入最后一段并 warn。
4. **投递**：`TurnOutputSegment` 列表随 turn delivery 交给渠道层，`deliver_segments` 逐段发送（`crates/aionui-channel/src/outbound.rs:196`），`SegmentDeduper` 防重复（`:53`）。
5. **回执/去重**：入站按消息 ID 去重（DB replay dedup 日志 `dropping replayed inbound message`），迁移 045 有唯一约束。

## 3. 配置项、默认值、优先级

| 配置                                | 默认          | 说明                                                                                      |
| ----------------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| `AIONUI_CHANNEL_SEGMENTED_DELIVERY` | 关            | `1/true/yes/on` 开启；未设置保持单条（`crates/aionui-common/src/feature_flags.rs:14-22`） |
| 单轮最大段数                        | 8             | `CHANNEL_MAX_DELIVERY_SEGMENTS`（`feature_flags.rs:9`）                                   |
| 去重来源过滤                        | Rest/External | 仅外部来源的回合走渠道投递（`outbound.rs:291-301`）                                       |
| 非绑定会话日志                      | debug         | 非渠道会话只在 debug 记录（`outbound.rs:333-338`）                                        |

优先级：显式开关 > 默认单条；分段失败（拼接校验不通过）> 回退单条。

## 4. 失败与降级路径

- 段文本拼接与整轮不一致 → 回退单条并 warn（`stream_relay.rs` 内 `channel segment texts do not cover the turn text`）。
- 段数超限 → 合并尾部（`channel delivery exceeded the segment cap`）。
- 投递重试：`outbound.rs:132-159` 的 retry；反复失败只记日志，不影响会话。
- 入站重复 → 按消息 ID 丢弃（`manager.rs:643-681`）。
- orphan 回合无 origin 时默认按 Rest 处理（BUG-047 已修：绑定优先 + 挂 delivery port）。

## 5. 可观测性（日志关键字）

- `channel segment texts do not cover the turn text; falling back to a single segment`
- `channel delivery exceeded the segment cap; merging trailing bubbles`
- `dropping replayed inbound message`
- `non-bound conversation` 相关 debug（仅渠道排障时开 debug）
- 重复投递判定口径见 doc-center `01-oa-dev/notes/2026-12-11-channel-duplicate-delivery-scan-method.md`。

## 6. 测试与验收

- 单测：`crates/aionui-conversation` 的分段测试（`stream_relay.rs:3703+`）；`crates/aionui-channel/outbound.rs:458+` 的 `deliver_segments_sends_each_segment_in_order_without_buttons`。
- 人工验收：MT-064（默认关单条 / 开启后逐气泡、空段跳过、超过 8 段合并、拼接失败回退单条）。

## 7. 代码地图

| 位置                                                                                                                                                                                                    | 作用                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `crates/aionui-common/src/feature_flags.rs:9-22`                                                                                                                                                        | 开关与段数上限                                                                                                                                       |
| `crates/aionui-conversation/src/stream_relay.rs:165-223`                                                                                                                                                | `build_channel_segments`                                                                                                                             |
| `crates/aionui-conversation/src/stream_relay.rs:1053`                                                                                                                                                   | 出站段组装调用点                                                                                                                                     |
| `crates/aionui-conversation/src/turn_delivery.rs:56-78`                                                                                                                                                 | TurnOutputSegment                                                                                                                                    |
| `crates/aionui-channel/src/outbound.rs:53-85,196-263,291-338`                                                                                                                                           | 去重、逐段投递、来源过滤                                                                                                                             |
| `crates/aionui-channel/src/outbound.rs:365,392,462-500`、`crates/aionui-db/src/repository/sqlite_channel.rs:577-609`、`crates/aionui-conversation/src/runtime_state.rs:217-225`、`service.rs:4504,4214` | BUG-023 P5-1094（`699bccfc`）：出站归属校验 fail-closed + 原子 origin 快照                                                                           |
| `crates/aionui-channel/src/manager.rs:643-681`                                                                                                                                                          | 入站回放去重                                                                                                                                         |
| `crates/aionui-channel/src/plugins/lark/plugin.rs:860-930`                                                                                                                                              | 飞书入站解析（无 `post` 分支）                                                                                                                       |
| `crates/aionui-channel/src/plugins/weixin/plugin.rs`（`:203` capabilities、`:212` send_file）、`crypto.rs`、`api.rs`（`:254/:298/:333/:393`）、`types.rs`                                               | 微信出站文本 + 文件/图片（BUG-087 P5-1093 `45273a87`：AES-128-ECB/PKCS#7 + MD5，getuploadurl → CDN 上传 → sendmessage image_item/file_item；未真机） |

## 8. 已知限制与未验证场景

- **飞书 `post` 富文本/语音转写被丢弃**：入站 match 无 `post` 分支，回退占位串（BUG-056，open）；文件消息空文本可能触发空内容错误。
- **微信媒体发送**：出站文件/图片已实施（BUG-087 partial，P5-1093 AionCore `45273a87`：`capabilities` `file_send`/`image_send` true、getuploadurl → AES-ECB 加密 → CDN 上传 → sendmessage `image_item`/`file_item`；协议无官方文档仅对齐旧参考实现 `6b47d79bd`，未真机）；**入站媒体仍丢弃**（延后 P5-1042）。
- 分段仅对「app 文本气泡」生效；工具卡、思考、图片不单独成段。
- BUG-023 重复投递：partial（P1 `d9df90ee` + P2/P3 `699bccfc` 已实施，待 MT-119 真机；入站内容级去重按用户拍板 §5 #22 不做，继续观察真实渠道流量，扫描口径见 doc-center 笔记）。
- 渠道自愈（BUG-013）只覆盖 Local 模式；AionPro 登录链不适用。
