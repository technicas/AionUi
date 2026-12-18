# Fork Release Checklist

Tick every item. Items marked **必查** are required for every fork release; items marked
**按版本选查** apply only when the release touches that area or when the listed
condition holds. Any unchecked 必查 item blocks delivery.

## A. Pre-flight (必查)

- [ ] AionUi repo: branch `maintain/v2.2.x`, HEAD matches task baseline, `git status --porcelain` empty.
- [ ] AionCore repo: branch `maintain/v2.2.x`, HEAD matches task baseline, working tree clean (frozen).
- [ ] Unpushed counts recorded for both repos (`git rev-list --count origin/maintain/v2.2.x..HEAD`).
- [ ] No residual `cargo` / `rustc` / `makensis` processes; running app processes left untouched.
- [ ] `BUNDLE_DIR` and `PACK_OUT` do not exist; previous pack-out/bundle dirs retained as rollback.
- [ ] Scratch directory `%TEMP%\<TOPIC>\` created; nothing written into repo/user data/desktop.
- [ ] `aionrs` tag/rev unchanged unless task says otherwise (`Cargo.lock` pinned `v0.2.18` = `9109ee0d…`).

## B. Documentation consistency before build (必查, AGENTS #5)

- [ ] `CHANGELOG.md` version-map + entry placeholders created (`<待 <TOPIC> 回填>`), all prior rows intact.
- [ ] `VERSIONING.md` placeholder row + backfill note updated.
- [ ] `ISSUES.md` / `FEATURES.md` / `features/<slug>.md` wording agrees:「`<VERSION>` 起包含，`<PREV_VERSION>` 及更早不含」, status matches ledger (fixed only when implementation landed; pending real-device test noted).
- [ ] `MANUAL-TESTS.md` has new MT entry with `pending` status and version column.
- [ ] No contradictory commit hashes / statuses / known limitations across the five docs.
- [ ] `bun x oxfmt` run on changed docs; `git diff --check` exit 0.
- [ ] Placeholder commit created locally (Chinese message, no AI signature) and recorded as build-time HEAD.

## C. AionCore bundle

- [ ] **必查**: Decide rebuild vs reuse from source diff (`git -C D:\AionUi\AionCore diff --name-only <prev>..HEAD`).
- [ ] If rebuild (**必查**):
  - [ ] Plain cargo release env: `RUSTUP_HOME`/`CARGO_HOME=D:\AionUi\.tools\rust`, `CARGO_TARGET_DIR=D:/AionUi/.build/aioncore-target`, `CARGO_NET_OFFLINE=true`.
  - [ ] Launched detached (WMI/Start-Process) — agent turn would kill child processes.
  - [ ] **include_dir trap**: `cargo clean -p aionui-extension -p aionui-assistant --release` only when embedded assets changed without Rust source triggering rebuild; not needed for pure Rust source changes.
  - [ ] Log shows `Compiling aionui-ai-agent` + downstream crates re-linked; `exit=0`; warning count recorded (compare with previous).
  - [ ] New `aioncore.exe` sha256/size **different** from previous bundle; `--version` → `aioncore 0.2.2`; mtime recorded.
- [ ] If reuse (**必查**): record reused `PREV_BUNDLE_DIR`, sha256/size and `--version`; do not claim a rebuild.
- [ ] `managed-resources` copied from previous bundle (no redownload); `diff -rq` exit 0.
- [ ] String regression vs previous: 5 design assistants (`frontend-design`, `hallmark`, `ux-ui-agent-skills`, `huashu-design`, `unslop`), `sloplint`, `design_lint.py`; old REQ-033 `ContextResetAdvisory`=0 and `AIONUI_TEAM_CONTEXT_ADVISORY`=0.

## D. NSIS package (必查)

- [ ] Env: `AIONUI_BACKEND_LOCAL_BUNDLE_DIR=<BUNDLE_DIR>`, `AIONUI_PACK_OUT_DIR=<PACK_OUT>`, `AIONUI_HUB_SKIP=1`, `AIONUI_BUILD_OUT_DIR=` empty.
- [ ] Launched detached via WMI; PID recorded.
- [ ] `nsis.log` contains `Using local aioncore bundle: <BUNDLE_DIR>` and `Build completed!`; `nsis.exit` = `exit=0`.
- [ ] Wall time, Vite module counts, warning counts (`(!)`, prebuild-install warn, DEP0190) recorded **vs previous log**.
- [ ] No failure hidden/retried; `D:\AionUi\App` untouched.
- [ ] Migration file count recorded (`ls crates/aionui-db/migrations/*.sql | wc -l`) vs previous.

## E. Package verification (`scripts/verify-fork-pack.ps1`, 必查)

- [ ] Installer size + sha256 recorded; latest.yml `version` matches and sha512 equals installer SHA512 base64.
- [ ] `win-unpacked\AionUi.exe` FileVersion / ProductVersion / FileDescription recorded.
- [ ] asar root `package.json` `version`/`main` matches.
- [ ] Bundled `resources\bundled-aioncore\win32-x64\aioncore.exe` sha256/size equals bundle dir; `--version` matches.
- [ ] Script exit code 0; output archived in report/backfill.
- [ ] New release strings included via `-Strings` when built-in defaults miss them.

## F. Version-selective checks (按版本选查)

- [ ] No regression in existing UI folds: `teammate-fold-toggle`=1, `teammate-fold-body`=2, `teammate-fold-toolbar`=1, `teammate-fold-all`=1, `teammate-fold`=3.
- [ ] Turn ledger/tail strings: `turn-activity-tail`=2, `turn-activity-truncated-chip`=1, `truncatedTail`=27, `turn-activity-row-toggle`=1, `data-scroll-mode`=1, `turn-activities`=3.
- [ ] Settings/display: `sessionDisplayMode`=146, `TurnActivity`=3, `toolSteps`=46, `查看步骤`=2, `停止任务`=2, `后台任务`=3.
- [ ] Encoding/channel: `unsupportedEncoding`=27, `saveUnmappable`=27, `AIONUI_CHANNEL_SEND`=1, `UNSUPPORTED_ENCODING`=1, `ENCODING_UNMAPPABLE`=1 (asar); `AIONUI_CHANNEL_SEND`=5, `channel-file-send`=4, `im/v1/files`=1 (aioncore).
- [ ] REQ-033 absent: `ContextResetAdvisory`=0, `AIONUI_TEAM_CONTEXT_ADVISORY`=0 (both asar & aioncore).
- [ ] BUG-166 CSS (when `MessageList-*.css` contains `._tf*_`): all three `._tfShell_` / `._tfToggle_` / `._tfBody_` rules contain `box-sizing:border-box` (3/3); CSS hash unchanged vs previous.
- [ ] REQ-041 / context window (when release includes it): `contextWindow`=174, `contextWindowPlaceholder/Tip/Range/ClearUnsupported`=40 each (fork.52 baseline: 174→30, new keys 0).
- [ ] REQ-040 design assistants (when present): 5 assistant counts 32/247/419/519/69, `sloplint`=64, `design_lint.py`=49; `enabled_skills` and `9109ee0` deltas noted.
- [ ] REQ-038 / REQ-039 / other earlier features: compare key counts against previous asar/exe and explain every change.
- [ ] Front-end asset hashes changed where expected (`MessageList-*.js`, `index-*.js`); CSS unchanged if no CSS edits.
- [ ] If new binary differs only by a rebuild with no unique embedded string: evidence = sha/size delta + `Compiling <crate>` log line; state it explicitly.

## G. update-app.cmd (必查)

- [ ] Line 22 `PACKSRC` → new `<PACK_OUT>\win-unpacked`.
- [ ] Line 23 fallback → previous `<PREV_PACK_OUT>\win-unpacked`.
- [ ] Line 24+ shows older pack-out dirs shifted down, none removed.
- [ ] File encoding/line endings preserved; `D:\AionUi\App` not referenced as copy target and not modified.
- [ ] Script verification (`verify-fork-pack.ps1`) confirms lines 22–25.

## H. Backfill, archive, report (必查)

- [ ] CHANGELOG/VERSIONING placeholders fully replaced (search `<待 <TOPIC>` returns 0).
- [ ] Backfill includes actual fingerprints, cargo/NSIS timings, warning comparison, verification summary, update-app lines, unpushed before/after, migration count.
- [ ] `bun x oxfmt` + `git diff --check`; backfill commit local only, Chinese, no AI signature.
- [ ] `verify-fork-pack.ps1` re-run after backfill shows clean repos and expected unpushed counts.
- [ ] doc-center report written (conclusion / evidence / unverified + assumptions + 与你描述有出入 if any), explicit `git add`, Chinese commit, no AI signature, pushed to local Gitea.
- [ ] Memory index line appended with topic + conclusion + doc-center path.
- [ ] Lead report sent with fixed first line + all fingerprints + unverified items.
- [ ] No push to GitHub, no `just push`, no tag unless milestone explicitly declared.
