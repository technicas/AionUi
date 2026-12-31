# AionUi - Project Guide

All contributors (human and AI) must follow [CONTRIBUTING.md](CONTRIBUTING.md) before opening a PR. ([Chinese version](CONTRIBUTING.zh.md))

## Fork Maintenance (required reading)

This repository is a self-maintained fork. Before starting any fork work:

1. Read [docs/fork/ISSUES.md](docs/fork/ISSUES.md) — the single backlog for requirements and bugs. Pick work from the「待处理」section.
2. **Docs first.** Before implementing, write the symptom, root cause (with file:line evidence), fix approach, known limitations and relapse criteria into [docs/fork/ISSUES.md](docs/fork/ISSUES.md) (and BUGFIXES/FEATURES when applicable), then implement. A change whose archive record is missing or contradicts the code is not complete; when the two disagree, fix the record first.
3. Update [docs/fork/CHANGELOG.md](docs/fork/CHANGELOG.md) after every build or release (baseline, commits, artifact sha256).
4. Any change that needs human confirmation must be added to [docs/fork/MANUAL-TESTS.md](docs/fork/MANUAL-TESTS.md) before the build.
5. **Release consistency.** Before building or publishing a release, check that CHANGELOG, ISSUES, BUGFIXES, FEATURES and MANUAL-TESTS agree on what shipped: same commit hashes, same fixed/failed status, same known limitations. A package whose records contradict the code or each other is not deliverable; fix the records first and name the discrepancy in the build report.
6. **One writer per repository**: only one agent may modify a given repository's working tree at a time. Parallel edits to the same crate caused duplicate function definitions, duplicate test names and a twice-injected CLI flag (2026-12-08, REQ-009). Assign a file-owning task to exactly one teammate; others wait.
7. **Network**: GitHub requires the user's Clash Verge proxy. If a GitHub operation (clone/fetch/Release/API) fails with timeout or TLS errors, ask the user to confirm the proxy is running before treating it as a repo or command problem.
8. **Never bypass a failing gate**: when `just push` (lint / format / typecheck / i18n / test) fails, fix the root cause and rerun. Do not skip the gate, delete or weaken assertions, or push directly with `git push`. A red gate is a real defect until proven otherwise.
9. **Evidence over confidence**: separate what a command or file actually shows from what you infer. Never report "X is caused by Y" or "X is fixed" without a code/command citation and, for user-visible behavior, a real run. If a sub-agent reports a conclusion, open the cited file before repeating it.
10. **Temp artifacts**: write scratch output only under `%TEMP%\<topic>\`; never into the repo, user data directories, or the desktop. Clean up when done.
11. **Versioning**: every build follows `docs/fork/VERSIONING.md` — occupy a new `2.2.2-fork.N` in the CHANGELOG map before building; versions are never reused.
12. **Test cost discipline**: during development, verify only the affected scope (the changed crate/package plus format and lint). The full suite is the push gate's job and runs once there. Do not run the full suite after every intermediate change — it duplicates the gate, and in a large Rust workspace it blocks the single writer for 30–45 minutes. Batch local commits and push at a milestone; run the full gate once before pushing and before building a release.
13. **Gate progress visible**: on Windows run every push gate through `pwsh scripts/gate-push.ps1` — it opens a visible progress window, writes the log under `%TEMP%\aionui-gate-<repo>\gate-<timestamp>.log`, self-checks window visibility (`window_visible` / `window_pid` at the top of the log), and passes the `just push` exit code through unchanged. Direct `just push` is rejected on Windows unless `AIONUI_GATE_ALLOW_DIRECT=1` is set for an interactive terminal; CI and macOS/Linux are unaffected (the script degrades to `tee`, no window). Put the log path in the first line of the report and report once whenever the stage changes (lint / fmt / typecheck / i18n / test / push).
14. **One full gate per machine**: never run a full suite in two repositories at the same time. Concurrent full gates saturate the CPU (observed: 100% and 26 build processes), slow the other gate's tests and cause timeout-type flakes. Serialize gates; wait for the other repository's gate to finish before starting yours.
15. **Format docs before committing**: run `bun x oxfmt <changed docs>` on every Markdown change before committing. `CHANGELOG.md` and `MANUAL-TESTS.md` have repeatedly failed `fmt-check` at the gate; do not rely on the gate to catch formatting.
16. **No push outside milestones**: do not run `just push` and do not push to GitHub unless the user/Lead explicitly declares a milestone. Outside milestones, commit locally only; builds and release packages must be produced from local source (`git` working tree / local commits), never by pulling or waiting for a remote push. **A milestone allows exactly one full gate run per repository.** Once the gate has pushed, do not start another full gate in the same milestone — not even to validate a follow-up gate-script, test-only, or docs-only commit. Keep such commits local and let the next milestone's gate validate them. Start the gate only after the user/Lead announces a milestone, and stop once that repository's push completes.
17. **Feature manual stays current**: when a REQ is marked `fixed` in `docs/fork/ISSUES.md`, update its entry in [`docs/fork/FEATURES.md`](docs/fork/FEATURES.md) and, for a core feature, the matching `docs/fork/features/<slug>.md` detail (trigger/defaults, config, code map, limitations). The diagnosing engineer checks this while doing ledger tasks; a fixed REQ with no matching FEATURES row/detail blocks that ledger task from being reported complete.
18. **Bug archive stays current**: when fixing a BUG, add root cause / fix approach / relapse criteria to [`docs/fork/BUGFIXES.md`](docs/fork/BUGFIXES.md); for an important defect also create `docs/fork/bugs/BUG-<n>.md` with the seven sections (symptom / repro / root cause / fix / verification / relapse criteria / related). Relapse criteria must name log keywords or observable metrics that actually exist. The diagnosing engineer checks this during ledger tasks; a fixed BUG with no archive row/detail blocks that ledger task from being reported complete.
19. **Release notice format**: after every release build, report in exactly this shape, newest version first. `update-app.cmd` must stay inline code (or plain text) — never inside a fenced code block, because fenced blocks do not participate in path detection and the user cannot click it.

    ```text
    ## <version> 已就绪

    **更新**：双击 `D:\AionUi\update-app.cmd`

    **安装包**：`<absolute path>`

    **sha256**：`<sha256>`

    **本版修复**：
    - <3–5 条，每条一句>

    **未推送**：AionUi <N> 个、AionCore <M> 个
    ```

    All fields must come from actual verification — never invent a sha256 or claim "verified". When AionCore has no changes, write `AionCore 0 个` or omit it.

20. **Proprietary / leaked source red line**: for unpacked, leaked, or non-open-source-licensed code (such as unpacked Claude Code binaries), learn mechanisms and trade-offs only. Never copy any source snippet, prompt text, upstream internal identifier, function name, constant expression or constant value, or upstream internal file path/line number into any file in this repository, design drafts, or doc-center prose. Cite only repository URLs/versions and high-level mechanisms, rewrite in your own words; evidence must cite this repository's own `file:line` and our own logs. Violation means rework and a cleanup sweep.

21. **Design / brief-plan before any change.** Any feature, bug fix, optimization, test/flake fix or behavior change must have a design draft (`D:\AionUi\design-drafts\pXXXX\design.md`) or a brief plan section in `ISSUES.md` (symptom, root cause with file:line, approach, acceptance) reviewed by the Lead before implementation starts. No plan → no implementation; no emergency exception. Pure ledger/docs/rollback backfill edits are exempt.

22. **User manual stays current**: every user-visible feature or behavior change (REQ/BUG) must, when completed, add or update the matching chapter under [`docs/fork/manual/`](docs/fork/manual/README.md) (user perspective: what it is / where / how to use / defaults & switches / limitations & known issues / applicable version) and update the status list in [`docs/fork/manual/chapters/c12-faq-and-limits.md`](docs/fork/manual/chapters/c12-faq-and-limits.md), in the same commit as the feature's ledger write-back (ISSUES/FEATURES/CHANGELOG). Follow the structure and status labels in `docs/fork/manual/README.md`. The diagnosing engineer checks this during ledger tasks; a user-visible change with no matching manual update blocks that ledger task from being reported complete. (2026-12-31 user rule: 「做功能顺手写使用手册」)

## Code Conventions

### File & Directory Structure

- **Directory size limit**: Prefer ≤ **10** direct children per directory; new or substantially reorganized directories must satisfy this.

See [docs/contributing/file-structure.md](docs/contributing/file-structure.md) for complete rules. Agents must also follow the `architecture` skill (`.claude/skills/architecture/SKILL.md`) when creating files or modules.

### Naming

- **Components**: PascalCase (`Button.tsx`, `Modal.tsx`)
- **Utilities**: camelCase (`formatDate.ts`)
- **Hooks**: camelCase with `use` prefix (`useTheme.ts`)
- **Constants files**: camelCase (`constants.ts`) — values inside use UPPER_SNAKE_CASE
- **Type files**: camelCase (`types.ts`)
- **Style files**: kebab-case or `ComponentName.module.css`
- **Unused params**: prefix with `_`

### UI Library & Icons

- **Components**: `@arco-design/web-react` — no raw interactive HTML (`<button>`, `<input>`, `<select>`, etc.)
- **Icons**: `@icon-park/react`

### CSS

- Prefer **UnoCSS utility classes**; complex styles use **CSS Modules** (`ComponentName.module.css`)
- Colors must use **semantic tokens** from `uno.config.ts` or CSS variables — no hardcoded values
- Arco theme overrides go in `packages/desktop/src/renderer/styles/arco-override.css`; component-scoped Arco overrides use CSS Module with `:global()`
- Global styles only in `packages/desktop/src/renderer/styles/`

Formatting rules (Oxfmt, Prettier-compatible):

- Single-element arrays that fit on one line → inline: `[{ id: 'a', value: 'b' }]`
- Trailing commas required in multi-line arrays/objects
- Single quotes for strings

### TypeScript

- Strict mode enabled — no `any`, no implicit returns
- Use path aliases: `@/*`, `@process/*`, `@renderer/*`
- Prefer `type` over `interface` (per Oxlint config)
- English for code comments; JSDoc for public functions

### Internationalization (i18n)

New or changed user-facing text must use i18n keys; do not introduce hardcoded strings. Languages and modules are defined in `packages/desktop/src/common/config/i18n-config.json`; the translation files live in `packages/desktop/src/renderer/services/i18n/locales/`.

See the `i18n` skill (`.claude/skills/i18n/SKILL.md`) for complete workflow, key naming, and validation steps.

## Architecture

Two process types — never mix their APIs:

| Process  | Path                             | Restriction     |
| -------- | -------------------------------- | --------------- |
| Main     | `packages/desktop/src/process/`  | No DOM APIs     |
| Renderer | `packages/desktop/src/renderer/` | No Node.js APIs |

Cross-process communication must go through the IPC bridge (`packages/desktop/src/preload/`).
See [docs/architecture/overview.md](docs/architecture/overview.md) for details.

## Testing

**Framework**: Vitest 4 (`vitest.config.ts`). Project coverage target is ≥ 80%; ordinary changes should add focused tests for changed behavior.

```bash
bun run test              # run all tests
bun run test:coverage     # with coverage report
```

See the `testing` skill (`.claude/skills/testing/SKILL.md`) for complete workflow and quality rules.

## Workflow

### Scope & Enforcement

- **Hard blockers**: process boundary violations, TypeScript errors, failing tests, unsafe IPC usage, missing i18n for new or changed user-facing text, and raw interactive HTML in new UI.
- **Current-change requirements**: naming, CSS, file placement, tests, docs, directory size, and single-file-directory rules apply to files created or meaningfully modified by the current change.
- **Ratchet rules**: existing directory size or single-file-directory violations do not require cleanup during ordinary feature work or bugfixes, but the current change must not make them worse.
- **No scope expansion**: implementation plans and reviews must not create extra tasks, phases, or acceptance criteria for cleanup unless the user asks for that scope.
- **Ignored working docs**: `docs/superpowers/` is intentionally gitignored for local Superpowers specs and plans. Do not force-add or otherwise commit files from this directory.

### During Development

Auto-fix as you edit:

```bash
bun run lint:fix       # auto-fix lint issues (oxlint)
bun run format         # auto-format all files (oxfmt)
bunx tsc --noEmit      # verify no type errors
```

If your changes touch `packages/desktop/src/renderer/`, `packages/desktop/src/renderer/services/i18n/locales/`, or `packages/desktop/src/common/config/i18n-config.json`, also run:

```bash
bun run i18n:types
node scripts/check-i18n.js
```

### Before Pushing

AI agents must not push unless explicitly asked. When pushing, use `just push`, never `git push`:

```bash
just push                          # lint → format-check → typecheck → test → git push
just push -u origin feat/branch    # same checks, with extra git push args
```

Any step that fails aborts the push. Fix the issue, commit, then retry.

For **documentation-only** changes (every changed file is `*.md` / `*.mdx`), use `just docs-push` — it format-checks the changed Markdown files and pushes without running the code gates. It refuses when any changed file is not documentation, so it cannot be used to bypass the gate for code.

```bash
just docs-push                     # docs-only: format-check changed Markdown → git push
just docs-push -u origin branch    # same checks, with extra git push args
```

> **Note for AI agents**: `just push` uses `--quiet` for lint — only errors cause failure. The project has many pre-existing lint _warnings_ which do NOT indicate failure. Judge success by exit code, not by output volume.

### Before PR (optional stricter check)

`prek` replicates the **exact CI pipeline** (includes end-of-file, trailing whitespace checks on all file types):

```bash
# One-time setup
npm install -g @j178/prek

# Run
prek run --from-ref origin/main --to-ref HEAD
```

> `prek` is read-only — it reports but does not fix. If it reports issues, run the auto-fix commands above, commit, then re-run.

### Commit & PR Format

Commits and PR titles must follow the Conventional Commit format defined in [CONTRIBUTING.md](CONTRIBUTING.md):

```text
<type>(<scope>): <subject>
```

Allowed types: `feat`, `fix`, `perf`, `refactor`, `docs`, `style`, `chore`, `test`, `ci`, `build`.

When opening a PR, fill in the PR body using [.github/pull_request_template.md](.github/pull_request_template.md) and complete its checklists honestly (only check items you actually ran or verified).

**NEVER add AI signatures** (Co-Authored-By, Generated with, etc.).

## Skills Index

| Skill            | Purpose                                                                                                                | Triggers                                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **architecture** | File & directory structure conventions for all process types                                                           | Creating files, adding modules, architectural decisions                                                                     |
| **i18n**         | Internationalization workflow and standards                                                                            | Adding or changing user-facing text, modifying `packages/desktop/src/renderer/services/i18n/locales/` or `i18n-config.json` |
| **testing**      | Testing workflow and quality standards                                                                                 | Writing tests, changing runtime behavior, fixing bugs, or claiming behavior is verified                                     |
| **bump-version** | Version bump workflow: update package.json, checks, branch, PR, tag release                                            | Bumping version, `/bump-version`                                                                                            |
| **fork-release** | Fork release workflow (2.2.2-fork.N): placeholder, AionCore bundle, NSIS, verify script, update-app, backfill, archive | 「出包」「出个包」「正式包」, 2.2.2-fork.N release packaging, verify-fork-pack                                              |

> Skills are located in `.claude/skills/` and contain project conventions that apply to **all** agents and contributors.
