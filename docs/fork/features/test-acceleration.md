# 测试加速（门禁耗时优化，P5-1225~1228 / P5-1243）

关联：P5-1222/1223/1224（工具链加速 sccache/rust-lld，配套）、P5-1225 画像（doc-center `01-oa-dev/reports/2026-12-24-p1225-test-time-profile.md`）、P5-1226（AionCore）、P5-1227（AionUi）、P5-1228（aionrs）、P5-1243（aionrs v0.2.27 门禁硬化）、P5-1252（加速后 AionCore 全量门禁实测）。**状态：已实施（内部工程优化，非用户功能；`2.2.2-fork.72` 起随包仓库测试/夹具；无产品行为变更；未真机/无 MT）**。

## 1. 画像（P5-1225，只读，基于既有门禁日志）

| 仓       | 基线（日志原文）                                                                                      | 主要慢因（事实/推断）                                                                                                                                                                                                                                                                                                                        |
| -------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AionCore | fork.70 成功门禁 `gate-20261223-223639.log`：10877 tests / Summary 1097.968s（18m18s），全门禁 27m19s | `aionui-app::*_e2e` 717 条 / 10,497s（60% CPU），中位 14.312s；夹具 `build_app()` → hydrate 对 44 个内建 agent 重复 `--version` 探测（`cli_probe.rs` 默认 inline 5s；`office_e2e::au2_unauthenticated_all_office_endpoints` 5 次 `build_office_app` 71.659s ≈ 14.3s/次）；`aionui-cron::service_integration` 79 条每条 hydrate（avg 12.26s） |
| AionUi   | `gate-20261223-230443.log`：715 files / 7350 tests / Duration 177.30s                                 | import 45% + environment 26% + tests 16%；top4 文件：`migrateAssistants.realFixture.test.ts` 33.72s（每用例 spawn 真 aioncore）、`static-server.unit.test.ts` 24.41s、`WebuiModalContent.dom.test.tsx` 16.21s、`PreviewPanel.dom.test.tsx` 12.62s；vitest 5.1.2 默认 `pool=forks`                                                            |
| aionrs   | `just-push-3.log`：2887 tests / Summary 94.643s（干净；`just-push-4` 110.120s/2 flaky 作负载对照）    | `aion-config` hooks 测试固定 sleep 5/10、`aion-agent::hooks_lifecycle_test` 25 条真实 shell 58s、background 3–5s sleep/进程树清理                                                                                                                                                                                                            |

- 收益估算（P5-1225）：AionCore 测试 18m18s→约 10–12min、门禁 27m19s→约 18–20min（估算，待实测）；AionUi 177s→约 120–140s；aionrs 约省 10–20%（负载/波动敏感）。

## 2. 实施

### 2.1 P5-1226｜AionCore 测试夹具跳探测（`09318970`，34 文件 +308/−76，基线上 仅测试 + ProbePolicy）

- 新增 `ProbePolicy.skip_version_probe`（**生产默认 false，保持不变**）与测试专用 `AppServices` 构造对（`ProbePolicy::skip_version_probes`：仍解析 PATH 可用性，只跳过 44 个内建 agent 的 `--version` 子进程探测）；`aionui-app` lib/e2e 与 `aionui-cron` service_integration 夹具切到测试构造；`office_e2e` 循环复用 1 个 app（原 5 次）；保留既有断言与覆盖；新增 skip-probe 单测（unix + windows）。
- 实测（P5-1226 实施回报）：`aionui-app` nextest 1032 passed / 392s（用例耗时 sum 基线 11448.9→6222.2s，**−45.7%**）；`aionui-cron` 79 passed / 31.7s；`aionui-ai-agent` 1353 passed；全量门禁：P5-1252 第 1 次因 `acp_session_sync` 时间窗口 flake 失败（`gate-20261224-040943.log`，BUG-199，已由 `01e13070` 轮询修复），第 2 次通过（18m28s，10932 passed / 53 skipped，tests 803.648s）。

### 2.2 P5-1227｜AionUi vitest 线程池 + 慢文件（`2c7af2aaa`，5 文件 +202/−73）

- `vitest.config.ts`：`pool: 'threads'`（复用 Node 进程避免 per-file fork 启动；保留 per-file isolation；commit 注释实测同机全量 forks 335.5s vs threads 193.2s）；`packages/web-host/src/static-server.ts`（**生产代码小幅调整**：stop 时按 socket 跟踪在途 HTTP 请求、空闲 keep-alive/未路由 TCP 立即回收，缩短关闭等待；非纯测试文件）、`tests/integration/migrateAssistants.realFixture.test.ts`（共享/条件等待）、`tests/unit/previews/PreviewPanel.dom.test.tsx`、`tests/unit/settings/WebuiModalContent.dom.test.tsx`。
- 实施回报（P5-1227）：static-server 18.3→2.05s、realFixture 17.9→7.43s、WebuiModalContent 12.96→8.48s、PreviewPanel 5.48→2.5s；全量全绿 193.23s（高负载机）；fork.72 AionUi 门禁实测 162.59s / 墙钟 3m09s（`gate-20261224-045709.log`）。

### 2.3 P5-1228 / P5-1243｜aionrs 测试瘦身与 v0.2.27 门禁硬化

- `05c22a2`（P5-1228，5 文件 +108/−95，仅测试）：hooks/shell/background 固定 sleep 与子进程启动瘦身（`hooks_test.rs`、`runner_test.rs`、`shell_supplemental_test.rs`、`manager_test.rs`、`hooks_lifecycle_test.rs`）；实施回报 nextest 2887 passed/4 flaky/2 skipped，~空闲墙钟对比未测（当时并发负载）。
- v0.2.27 门禁 4 遍（P5-1243）：第 1 次 `hooks_lifecycle` 并行争抢 → `04e60a4`（nextest 串行化 shell-hook lifecycle + 放宽 hook timeout 上限）；第 2 次 `manager_test` wait_marker 空读竞态 → `09b0890`；第 3 次并发负载 timing 失败 → `759bded`（tools/skills timing 硬化）；第 4 次 **2893 tests passed / 2 skipped / 0 flaky / Summary 139.017s**（高负载机），push `96786fd..759bded`，tag `v0.2.27`=`759bdec`。基线干净 94.643s 与 139s 环境负载不同，**不作直接加速比结论**。

## 3. 门禁前后数据（事实与待测）

| 仓       | 加速前基线                                                                                                                                                                    | 加速后                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AionCore | fork.70 门禁 27m19s（tests 10877 / 1097.968s）；fork.71 门禁 37m37s（tests 10910 / 1246.381s，含 aionrs v0.2.26 重编；`gate-20261223-223639.log`/`gate-20261224-011206.log`） | **fork.72 门禁 18m28s**（`gate-20261224-043610.log`：04:36:10 启动，`Summary [ 803.648s] 10932 tests run: 10932 passed (3 leaky), 53 skipped`，push `a4d75f73..01e13070`；含 `09318970` 夹具跳探测 + aionrs v0.2.27 重编；首跑 `gate-20261224-040943.log` 因 BUG-199 flake 在 829/10932 失败，`01e13070` 修复后通过；较 fork.71 墙钟 −19m）；局部：`aionui-app` nextest sum −45.7%、392s；fork.73 门禁（P5-1280）`<待回填>` |
| AionUi   | fork.70 门禁 177.30s（715 files/7350 tests）；fork.71 门禁 148.49s（721 files/7422 tests；`gate-20261224-015731.log`）                                                        | **fork.72 门禁 3m09s**（`gate-20261224-045709.log`：04:57:09 启动，`Test Files 725 passed (725)` / `Tests 7466 passed                                                                                                                                                                                                                                                                                                       | 4 skipped (7470)`/`Duration 162.59s`，push `5760a6314..389fac67e`；并行负载下与 fork.71 同量级，`pool=threads` + 4 慢文件优化已随包）；fork.73 门禁（P5-1282）`<待回填>` |
| aionrs   | v0.2.26 门禁 2887 tests / 94.643s（干净）                                                                                                                                     | v0.2.27 第 4 遍 2893 tests / 139.017s（高负载机，`%TEMP%\p1243\just-push-4.log`）；另 3 遍 flaky 已由 `04e60a4`/`09b0890`/`759bded` 硬化                                                                                                                                                                                                                                                                                    |

## 4. 已知底噪与剩余

- AionCore：44 个内建 agent 的 `--version` 真实探测仅在测试夹具跳过（生产默认仍探测）；e2e 剩余内存 DB + router + bcrypt 登录等夹具底噪仍在（P5-1225 估 1–3s/条；Lead 口径残余 e2e 约 ~6s/条，**待 P5-1252 门禁实测确认**）。
- AionUi：import/jsdom 环境占 71% 的底噪仍在（未做环境瘦身/进一步拆分）；`pool=threads` 依赖各文件隔离（保留 isolation）。
- aionrs：timing/shell/hooks 测试对主机负载敏感，v0.2.27 门禁需 4 遍（已加串行化/放宽超时/硬化等待）；绝对 wall 随负载波动。
- 未验证：fork.73 门禁（AionCore P5-1280 / AionUi P5-1282）实测待回填；aionrs 空闲墙钟收益；`pool=threads` 在 16 核以上/CI 环境表现；fork.72 门禁为高负载并行时段实测（AionUi 162.59s vs fork.71 148.49s），不单独作为加速比结论。
- 说明：本批绝大多数为测试/夹具/配置改动；`2c7af2aaa` 含 `packages/web-host/src/static-server.ts`（生产代码：stop 时按 socket 跟踪在途请求、空闲 keep-alive 立即回收，缩短关闭等待；随包需回归 WebHost 启停，未真机）；其余无产品运行时行为变更（`ProbePolicy` 生产默认 false）；无独立 MANUAL-TESTS 真机项。
