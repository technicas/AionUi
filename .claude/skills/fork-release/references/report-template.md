<!-- fork-release template: report — 填满全部 <PLACEHOLDER>；不用的节保留标题写 "N/A — <原因>"；不要删本节头注释；首行固定交付行（frontmatter 之后正文第一行）不得删改顺序。用法：工作稿 $W\report.md 与 doc-center 归档稿 D:\doc-center\01-oa-dev\reports\<YYYY-MM-DD>-p<PACK_TASK_ID>-fork<FORK_N>-pack.md 用同一骨架。 -->

---

title: "<VERSION> 出包交付（<VERSION>）"
date: <YYYY-MM-DD>
area: 01-oa-dev
type: report
summary: "<VERSION> 已出包：exe <bytes> B sha256 <INSTALLER_SHA256>；AionCore <AIONCORE_HEAD> bundle <bytes> B sha256 <BUNDLE_SHA256>（aionrs <AIONRS_TAG> <AIONRS_TAG_SHA>）；verify 首跑与回填后复跑均 <N>/<f>/<w> PASS（A=<A>/C=<C>/N=<N>，-SkipRepoClean + -AionCoreCommit <AIONCORE_HEAD>）；回填 <BACKFILL_COMMIT>（<n> 文件 +<a>/-<d>，ahead <k> 未 push）；preflight #2 同参 <T> 项 PASS <p>/FAIL <q>（<FAIL 项>，均预期）；update-app <before_sha8>…→<after_sha8>…；门禁 AionCore <n> passed、AionUi <n> passed，已推；未推 GitHub。"
---

# <PACK_TASK> <VERSION> 出包交付报告（<VERSION>）

<PACK_TASK>完成：<COMMIT> <提交标题>；改动 N 处、触及 M 个文件、门禁状态、是否推送、工作区是否干净。

日期：<DATE>（本机时间 <HH:MM>–<HH:MM>）｜任务：<PACK_TASK>（fork.<FORK_N> 阶段 4→8：archive→bundle→probe C→NSIS→asar probe→smoke→update-app→verify 首跑→回填→preflight #2→verify post→报告/归档）
状态：**已出包并本地回填（未推 GitHub、未打 tag、未安装/未覆盖 `D:\AionUi\App`、未运行 `update-app.cmd` 本体、未碰用户进程）**

## ① 结论

- 版本：`<VERSION>`
- 安装包：`<PACK_OUT>\AionUi-<VERSION>-win-x64.exe` **<bytes> B**（fork.<PREV_N> <prev_bytes> B，<+/-delta> B），mtime <YYYY-MM-DD HH:MM:SS>
- 安装包 sha256：`<INSTALLER_SHA256>`
- latest.yml：<bytes> B sha256 `<LATEST_YML_SHA256>`；version `<VERSION>`；sha512 `<LATEST_YML_SHA512>`；releaseDate `<RELEASE_DATE>`
- win-unpacked：`AionUi.exe` <bytes> B sha256 `<EXE_SHA256>` FileVersion `<VERSION>` ProductVersion <pv>；`app.asar` <bytes> B sha256 `<ASAR_SHA256>`；`bundled-aioncore\win32-x64\aioncore.exe` <bytes> B sha256 `<BUNDLED_CORE_SHA256>`（= bundle exe）；manifest source=<…> `<bundle 目录名>`
- AionCore bundle：`<BUNDLE_DIR>\aioncore.exe` **<bytes> B**（fork.<PREV_N> <prev_bytes> B，<delta> B）sha256 `<BUNDLE_SHA256>`，`--version` → `aioncore <ver>`；`managed-resources` <k> 文件继承 `<PREV_BUNDLE_DIR>`（逐文件 SHA256 0 差异，`cmp-dir.py` `IDENTICAL=True`）
- 构建源：`git -C D:\AionUi\AionCore archive <AIONCORE_HEAD>`（tar <bytes> B sha256 `<TAR_SHA256>`）→ Python `tarfile` 解包 `D:\AionUi\.build\aioncore-src-p<PACK_TASK_ID>`（<N> files，无 `.git`；Cargo.lock aionrs `<AIONRS_TAG>#<sha>`；migrations **<m>**）
- 构建时 HEAD：AionUi `<AIONUI_HEAD>`（落仓提交 `<PLACEHOLDER_COMMIT>` `<title>`，<n> 文件 +<a>/-<d>）；AionCore `<AIONCORE_HEAD>`；aionrs `<AIONRS_HEAD>`（tag `<AIONRS_TAG>`=`<AIONRS_TAG_SHA>`）
- 回填提交：`<BACKFILL_COMMIT>` `docs(release): backfill <VERSION> release record (<PACK_TASK>)`（<n> 文件 +<a>/-<d>；本地 ahead <k>，**未 push**）
- 门禁（Lead 已确认，非本任务执行）：AionCore `Summary [ <s>s] <n> tests run: <n> passed (<l> leaky), <k> skipped`，push <HH:MM:SS> `<base>..<sha>`（日志 `%TEMP%\aionui-gate-AionCore\gate-<stamp>.log`）；AionUi `Test Files  <n> passed (<n>)` / `Tests  <n> passed | <k> skipped (<m>)`，push `<base>..<sha>`，`GATE_DONE exit=0`（日志 `%TEMP%\aionui-gate-AionUi\gate-<stamp>.log`）
- verify：**首跑 exit 0，`== Summary: <N> checks, 0 failed, 0 warned ==` / `RESULT: PASS`**（A=<A> / C=<C> / N=70+A+C=<N>）；**verify post exit 0，`Summary: <N> checks, 0 failed, 0 warned` / `RESULT: PASS`**（unpushed=<k>）
- preflight #2（同 #1 同参，仅 OutFile=preflight-2.out.txt）：exit 1，`汇总: 共 <T> 项, PASS <p>, FAIL <q>（尚未满足（前置未齐） <u>, 错误 0）`，`FAIL 项: C4, D3`（均预期「尚未满足」，非错误）
- update-app.cmd：`<before_sha>`（<before_bytes> B）→ **`<after_sha>`**（<after_bytes> B）；L22 `set "PACKSRC=<PACK_OUT>\win-unpacked"`；L23 `if not exist "%PACKSRC%\AionUi.exe" set "PACKSRC=<PREV_PACK_OUT>\win-unpacked"`；备份 `<WORK_DIR>\backup\update-app.cmd.before`（<bytes> B sha `<before_sha>`）
- 三仓终态：AionUi `<BACKFILL_COMMIT>`（ahead <k>，`git status --porcelain` 空）；AionCore `<AIONCORE_HEAD>`（origin 同，ahead 0，dirty <d> = 4 个既有 untracked JSON）；aionrs `<AIONRS_HEAD>`（ahead 0）

## ② 阶段证据（自有目录 `<WORK_DIR>\`；`%TEMP%\p<PACK_TASK_ID>\` 仅周转）

| 阶段                        | 结果（原文数字）                                                                                                                                                                                                                                                     | 证据                                                                                                                                       |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1 archive                   | <tar bytes/sha；解包 files；无 .git；UTF-8 名；cmp 上一版差异>                                                                                                                                                                                                       | `evidence\extract.log`、`evidence\cmp-src.log`                                                                                             |
| 2 bundle                    | <WMI PID、bundle.exit、耗时、Finished、Compiling、warning/error 数、bundle.log sha、managed-resources 文件数/IDENTICAL>                                                                                                                                              | `evidence\bundle.log`、`evidence\cmp-dir-managed.log`、`bundle.cmd`、`bundle.exit`、`bundle.end`                                           |
| 3 probe C                   | <新/prev exe bytes+sha；推荐 C=<c> 全部 new>0 old=0（c/c，zero=[]）；回归 new>0 且 old>0；new=0 项照录（非推荐档）>                                                                                                                                                  | `evidence\probe-core.out`、`probe-core.json`、`probe-core.stdout.txt`                                                                      |
| 口径裁决（若有）            | <如：含逗号串的裁决 → 改用无逗号子串；probe 实测 new/old；原串仍留在 probe 证据>                                                                                                                                                                                     | `evidence\<裁决证据>.out`                                                                                                                  |
| 4 NSIS                      | <WMI PID、nsis.exit、耗时、nsis.log 大小/sha、`Using local aioncore bundle: …`、Vite 版本/模块数、N-API prebuild 行、`Binary verification passed`、`Build completed!`、taskkill/prebuild-install/DEP0190/(!)/error/warn 计数>                                        | `evidence\nsis.log`、`nsis.cmd`、`nsis.exit`、`nsis.end`                                                                                   |
| 5 asar probe                | <`toolSteps new=<t> old=<u> ; new==<expected>: True`；builtin OK/MISMATCH 数；回归数；候选 OK 数；推荐 A=<A>：A/A new>0 & old==0；info 项>                                                                                                                           | `evidence\probe-asar.out`、`probe-asar.json`                                                                                               |
| 6 冒烟                      | <win32-x64.node bytes/sha；`SMOKE_EXIT=0`（耗时）；smoke.out 原文（`SMOKE_ROW={"v":"ok"} SQLITE_VERSION=<ver>` + `SMOKE_OK`）；stderr 字节；db 已删；`RESULT: PASS`>                                                                                                 | `smoke\smoke.out`、`smoke\smoke.err`、`smoke\smoke-summary.*`（或 `evidence\smoke.*`）                                                     |
| 6 update-app                | <dry-run exit 0：before→after sha/size/LF；L22–L25；`sims (all_pass=True)` 5/5；`-Apply` exit 0 `APPLIED backup=…`；回读校验>                                                                                                                                        | `evidence\upd-dryrun.txt`、`evidence\upd-apply.txt`、`sim\` 5 个 `sim-*.cmd`                                                               |
| 7 verify 首跑               | <`VERIFY_RUN_EXIT=0`（耗时）；`ARGS_CHECK …`；`== Summary: <N> checks, 0 failed, 0 warned ==` / `RESULT: PASS`；参数（-PackPath/-BundlePath/-PrevPackOut/-UpdateAppCmd/-AionCoreCommit/-AsarStrings <A>/-AionCoreStrings <C>/-SkipRepoClean）；日志 git 段 unpushed> | `evidence\verify.log`（大小/sha）、`verify-run.ps1`、`evidence\verify-run.stdout.txt`                                                      |
| 8 回填                      | <backfill：<r> 条规则全 OK、占位计数 <p>、residual 全 0、`--apply` 写 <n> 文件、备份 before_docs 文件数；oxfmt/--check/diff-check exit；numstat；commit；ahead>                                                                                                      | `evidence\backfill-dryrun.txt`、`evidence\backfill-apply.txt`、`evidence\inventory-pre.txt`、`evidence\inventory-post.txt`、`before_docs\` |
| 9 preflight #2              | <exit 1；汇总行；FAIL 项 C4、D3 原文；其余 PASS>                                                                                                                                                                                                                     | `evidence\preflight-2.out.txt`、`evidence\preflight-2-command.txt`                                                                         |
| 10 verify post              | <`VERIFY_POST_EXIT=0`（耗时）；同 N/0/0 PASS；unpushed；与首跑日志 diff 行数>                                                                                                                                                                                        | `evidence\verify-postfill.log`、`evidence\verify-post-run.stdout.txt`                                                                      |
| 首跑验收（仅 fork.84 首版） | <按 `references/first-run-acceptance.md` 记分卡 6 项实测与判定（K1–K6）>                                                                                                                                                                                             | `<WORK_DIR>\evidence\first-run-acceptance.md` 或报告附表                                                                                   |

### 定稿口径（A=<A> / C=<C> / N=<N>）

- **A = <A>**（`-AsarStrings`）：回归 <r>（<…>）+ X1 `<VERSION>` + 旧推荐 <n>（<…>）+ 新推荐 <n>（<…>）…
- **C = <C>**（`-AionCoreStrings`）：回归 <r>（<…>）+ 旧新增推荐 <n>（<…>）+ 新推荐 <n>（<…>）…
- probe 实测 `new=0` 项（照录、不入表）：<…>
- 口径说明（如含逗号串的处理）：<…>

### 回填明细（`docs/fork/`，commit `<BACKFILL_COMMIT>`）

- `CHANGELOG.md`（<a/d> 行）：<逐行说明>
- `VERSIONING.md`：<…>
- `FEATURES.md` / `ISSUES.md`：<…>
- 回填后 `docs/fork` 中 `待回填` / `待回填（` 命中均为 0。

## ③ 三问

1. **未核对的部分**：<…>
2. **最不确定的三点**：<…>
3. **做过的假设及失效影响**：<…>

（若上游/用户描述与代码、日志事实不符，在本节前单开 `## 与你描述有出入` 一节并注明核实方式；无则写「无」。）

## ④ 规则 19 通知草案（供 Lead 核验后发用户）

<按 references/notice-template.md 填写，完整保留其六段结构；此段内 update-app.cmd 必须行内代码，禁 fenced block>

<!-- 填写卡（不随文件交付）：frontmatter 必填 title/date/area/summary；归档：git -C D:\doc-center add <显式文件路径> → commit → push origin（本机 Gitea http://localhost:3000/pyxyzn/doc-center.git，禁公网远程）；禁 git add -A；INDEX.md 禁手改（pre-commit 重建）；summary 为单行、含核心指纹；①结论 ≤1 屏；三问必答。 -->
