---
name: fork-release
description: |
  Self-maintained fork release workflow for AionUi (2.2.2-fork.N). Use when the
  user says "出包", "发布新版本", "出个正式包", "2.2.2-fork.N", or asks to package
  a fork build with AionCore bundle + NSIS + update-app.cmd + doc-center archive.
---

# Fork Release Skill

High-frequency release procedure for the AionUi fork (`2.2.2-fork.N`). Every field in
this skill is parameterized — never hardcode a version, path, commit or sha256.

**Announce at start:** "I'm using fork-release skill to prepare and verify the fork package."

## Trigger Conditions

- User/Lead says「出包」「出个包」「打正式包」「出正式包」「发布新版本」, or names `2.2.2-fork.N`.
- A release task explicitly asks for an AionUi installer + AionCore bundle + `update-app.cmd` update.

## Required Inputs (collect before touching anything)

| Parameter         | Meaning                                                               | Example (fork.53)                                            |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------ |
| `VERSION`         | New fork version, strictly `2.2.2-fork.N` (N never reused)            | `2.2.2-fork.53`                                              |
| `PREV_VERSION`    | Previous shipped version                                              | `2.2.2-fork.52`                                              |
| `AIONUI_BASE`     | AionUi source baseline commit (before version bump)                   | `6289da0bb`                                                  |
| `AIONCORE_HEAD`   | AionCore HEAD frozen at build time                                    | `4644c97c`                                                   |
| `REBUILD_CORE`    | Whether AionCore must be rebuilt (`yes` when any Rust source changed) | `yes`                                                        |
| `BUNDLE_DIR`      | New AionCore bundle dir                                               | `D:\AionUi\.build\aioncore-bundle-p890`                      |
| `PACK_OUT`        | New pack-out dir                                                      | `D:\AionUi\.build\pack-out-p890`                             |
| `PREV_BUNDLE_DIR` | Previous bundle dir (reuse / rollback / managed-resources)            | `D:\AionUi\.build\aioncore-bundle-p880`                      |
| `PREV_PACK_OUT`   | Previous pack-out dir (rollback line + string baseline)               | `D:\AionUi\.build\pack-out-p880`                             |
| `TOPIC`           | Scratch dir under `%TEMP%`, e.g. `pNNN`                               | `%TEMP%\p886`                                                |
| `DOC_REPORT`      | doc-center report path                                                | `D:\doc-center\01-oa-dev\reports\<date>-pNNN-forkNN-pack.md` |

Fixed machine paths (verify they still hold; do not invent new ones):

- AionUi repo `D:\AionUi\AionUi`, AionCore repo `D:\AionUi\AionCore`
- Update script `D:\AionUi\update-app.cmd`, running app dir `D:\AionUi\App` (**never touch**)
- Rust toolchain `D:\AionUi\.tools\rust`, shared target `D:\AionUi\.build\aioncore-target`
- doc-center repo `D:\doc-center` (push to local Gitea only)

## Workflow

### 1. Pre-flight (evidence first)

- [ ] `git -C <repo> rev-parse HEAD`, `git -C <repo> branch --show-current`, `git -C <repo> status --porcelain` for **both** repos: must be on `maintain/v2.2.x`, clean working tree, HEADs equal the task baseline.
- [ ] Record unpushed counts: `git rev-list --count origin/maintain/v2.2.x..HEAD` (both repos).
- [ ] No residual compile processes (`cargo`, `rustc`, `makensis`). Running `aioncore.exe` app processes are fine — do not kill them.
- [ ] Target `BUNDLE_DIR` and `PACK_OUT` do not exist yet; old pack-out dirs stay as rollback points.
- [ ] Create scratch dir `%TEMP%\<TOPIC>\`; all logs/scripts live there.
- [ ] Read `docs/fork/{CHANGELOG,VERSIONING,ISSUES,FEATURES,MANUAL-TESTS}.md` and check release consistency (AGENTS.md #5): commit hashes, fixed/partial states, known limitations, `2.2.2-fork.N 起包含；fork.(N-1) 及更早不含` wording, MT entries. Fix contradictions before building.

### 2. Version placeholder (local commit, no push)

- `package.json` root `version` → `VERSION`.
- `docs/fork/VERSIONING.md`: append placeholder row after previous version; update the backfill note.
- `docs/fork/CHANGELOG.md`: append placeholder row in the version map + `待构建` entry with `<待 <TOPIC> 回填>` placeholders.
- `docs/fork/ISSUES.md`, `FEATURES.md`, `features/<slug>.md`: update wording to「`<VERSION>` 起包含，`<PREV_VERSION>` 及更早不含」; keep/derive status from ledger.
- `docs/fork/MANUAL-TESTS.md`: add next MT ID(s) for user-visible behavior, status `pending`, verification version column `—（<VERSION> 起可验；<PREV_VERSION> 及更早不含）`.
- Format changed docs: `bun x oxfmt <files>`; verify `git diff --check` exit 0.
- Commit locally only (Chinese message, `chore(release): 占位 <VERSION> 并准备更新日志`, **no AI signature / no Co-Authored-By**). Record the placeholder commit hash — it is the build-time HEAD.

### 3. AionCore bundle (only when `REBUILD_CORE=yes`)

- When no Rust source changed: reuse `PREV_BUNDLE_DIR`; verify its `aioncore.exe` sha256/size and record that it is reused (no rebuild claims).
- When source changed: plain cargo release, detached from the agent turn (WMI `Win32_Process.Create` or `Start-Process`; the agent turn reclaims child process trees):
  - Write `%TEMP%\<TOPIC>\bundle.cmd` with: `RUSTUP_HOME=<tools>\rust`, `CARGO_HOME=<tools>\rust`, `CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`, `CARGO_NET_OFFLINE=true`, `PATH=<tools>\rust\bin;%PATH%`, `cargo build --release > bundle.log 2>&1`, write `bundle.exit` (`exit=%ERRORLEVEL%`) and `bundle.end`.
  - **include_dir trap**: `cargo clean -p aionui-extension -p aionui-assistant --release` is required only when embedded asset files changed but Rust sources did not trigger recompilation. Do **not** clean when only Rust source changed unless assets also changed.
  - Wait for `bundle.exit`; confirm `exit=0`, record `Finished ... target(s) in ...`, warning count, compiled crates (must include `aionui-ai-agent` + downstream re-link when it changed).
  - Copy `aioncore-target/release/aioncore.exe` → `BUNDLE_DIR\aioncore.exe`; copy `PREV_BUNDLE_DIR\managed-resources` → `BUNDLE_DIR\managed-resources` (do not redownload) and confirm `diff -rq` exit 0.
  - Record size/sha256 (must differ from previous when rebuilt), mtime, `--version` (`aioncore 0.2.2`).
  - String check: 5 builtin design assistants + `sloplint` / `design_lint.py` regression; compare against previous bundle and note deltas.

### 4. NSIS package (detached)

- Write `%TEMP%\<TOPIC>\nsis.cmd`:
  - `AIONUI_HUB_SKIP=1`, `AIONUI_BUILD_OUT_DIR=` (empty), `AIONUI_BACKEND_LOCAL_BUNDLE_DIR=<BUNDLE_DIR>`, `AIONUI_PACK_OUT_DIR=<PACK_OUT>`.
  - `node scripts/build-with-builder.js x64 --win --x64 > nsis.log 2>&1`, then write `nsis.exit` / `nsis.end`.
- Launch via WMI `Win32_Process.Create` (`cmd.exe /c ...`); record PID.
- Wait for `nsis.exit` = `exit=0`; log must contain `Using local aioncore bundle: <BUNDLE_DIR>` and `Build completed!`.
- Record wall time, Vite module counts, warning counts (`(!)`, prebuild-install warn, DEP0190) **compared to previous version's log**, not absolute.
- Never touch `D:\AionUi\App`; never delete previous pack-out dirs.

### 5. Verify package (read-only script)

Run:

```powershell
pwsh -NoProfile -File scripts/verify-fork-pack.ps1 `
  -PackPath "<PACK_OUT>\AionUi-<VERSION>-win-x64.exe" `
  -BundlePath "<BUNDLE_DIR>" `
  -PrevPackOut "<PREV_PACK_OUT>" `
  -UpdateAppCmd "D:\AionUi\update-app.cmd"
```

- Script checks installer size/sha256, `latest.yml` version + sha512, `AionUi.exe` FileVersion/ProductVersion, asar root `package.json` version, bundled `aioncore.exe` sha256/size/`--version`, key string counts vs previous pack, BUG-166 CSS when present, `update-app.cmd` lines 22–25, both repos HEAD/clean/unpushed.
- Non-zero exit = not deliverable; fix the cause (do not paper over). Record the full output in the report/backfill.
- Add version-specific new strings with `-Strings` (e.g. `REQ-041` keys) when the built-in list does not cover the release.

### 6. Update `D:\AionUi\update-app.cmd`

- Line 22 → `set "PACKSRC=<PACK_OUT>\win-unpacked"`.
- Line 23 → `if not exist "%PACKSRC%\AionUi.exe" set "PACKSRC=<PREV_PACK_OUT>\win-unpacked"`.
- Following lines keep older rollbacks shifted down by one (p875/p870/...). Preserve file line endings; never point at unverified output; never touch `D:\AionUi\App`.

### 7. Backfill (local commit, no push)

- Replace every `<待 <TOPIC> 回填>` in `CHANGELOG.md` / `VERSIONING.md` with measured values: placeholder commit, build-time HEAD, installer path/size/sha256, latest.yml sha512, bundle sha256/size/build time/cargo time/warnings, package verification summary, update-app lines, unpushed counts (before/after backfill), migration file count, change list (`git diff --name-only`).
- Run `bun x oxfmt` on changed docs; `git diff --check`; commit locally (`chore(release): 回填 <VERSION> 构建记录`); no AI signature; no push.

### 8. doc-center archive

- Write report to `<DOC_REPORT>`: ① conclusions + fingerprints ② evidence tables (timings, warnings, verification outputs, consistency check) ③ unverified/risks + assumptions and "与你描述有出入" if any.
- Add explicit path only: `git -C D:\doc-center add <file>`; Chinese commit; no AI signature; push to local Gitea (`origin`, localhost:3000). Never `git add -A`.
- Append one memory index line (topic + conclusion + doc-center path), not a second full copy.

### 9. Report to Lead (final read-only review)

- Fixed first line: `<任务>完成：<commit> <提交标题>；改动 N 处、触及 M 个文件、门禁状态、是否推送、工作区是否干净。`
- Include: version, installer path/size/sha256, latest.yml sha512, FileVersion, aioncore sha256/size/`--version`/diff vs previous, REQ/new-string counts + regression counts, update-app lines, placeholder/backfill commits, doc-center commit, unpushed counts, unverified items, assumptions.
- Lead performs final read-only review; only then deliver to user.

## Red Lines

- No `git push` and no `just push` outside an explicitly declared milestone; release builds come from local commits only. Never pull/wait for remote.
- Chinese commit messages; **no AI signature** (no `Co-Authored-By`, no `Generated with`).
- All scratch files only under `%TEMP%\<TOPIC>\`; keep `nsis.log` (and bundle log) for evidence.
- Fail loudly: report raw failure text, do not retry to hide the first error, do not bypass a failing check.
- Do not modify product source/tests/build scripts during a release (only `package.json` version + docs + `update-app.cmd`).
- Do not overwrite or install into a running `D:\AionUi\App`; do not kill running app processes; do not remove previous artifacts.
- Never build or deliver from an unrecorded HEAD; never skip sha256; never use cached/remote artifacts as this build's output.
- Do not hardcode version numbers, paths, hashes or commit IDs in this skill — always take them from the task inputs and measured output.

## Reference: P5-886 / fork.53 actual run

| Step               | Actual value (2026-12-18)                                                                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline           | AionUi `6289da0bb` → placeholder `6593df3b0`; AionCore `4644c97c`; aionrs `v0.2.18` (`9109ee0`) unchanged                                                                                            |
| Core rebuild       | WMI PID 48508, `cargo build --release` 2m41s, exit 0, 0 warning, 9 crates (`aionui-ai-agent` + 7 downstream + `aionui-app`); exe 134,853,632 B sha256 `34fcf471…` (p880 `270c917b…` / 134,849,024 B) |
| managed-resources  | copied from p880, `diff -rq` exit 0                                                                                                                                                                  |
| NSIS               | WMI PID 28968, 16:53:13→16:58:55 = 5m42s, exit 0; Vite 577/6/8437 modules; warnings 10 `(!)` + 2 prebuild + 1 DEP0190 (same as fork.52)                                                              |
| Installer          | `D:\AionUi\.build\pack-out-p890\AionUi-2.2.2-fork.53-win-x64.exe` 211,799,097 B sha256 `6f63e99d…`; latest.yml sha512 `2OOIWS/B3…` matched openssl                                                   |
| New strings        | app.asar `contextWindowPlaceholder/Tip/Range/ClearUnsupported`=40 each (fork.52=0), `contextWindow`=174/30; `contextWindow` new in REQ-041                                                           |
| Regression         | 5 design assistants (32/247/419/519/69), `sloplint` 64, `design_lint.py` 49; old REQ-033 `ContextResetAdvisory`=0; CSS `MessageList-*.css` 3 rules contain `box-sizing:border-box`                   |
| update-app         | line 22 `pack-out-p890\win-unpacked`, line 23 `pack-out-p880`, line 24 `p875`                                                                                                                        |
| Backfill & archive | local commit `b6f5493c7`; doc-center `d4815e7`; unpushed AionUi 286 / AionCore 74                                                                                                                    |
| Pitfall note       | `provider context window is smaller...` string existed in both p880/p890; distinguishing rebuilt vs reused binary relied on sha/size + `Compiling aionui-ai-agent`, not on a single embedded string  |

See `references/checklist.md` for the per-release tick list.
