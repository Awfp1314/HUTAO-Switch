# Repository Guidelines

## Fork Context & Agent Instructions

This repository is the user's personal fork of CC Switch, developed as the HUTAO Switch custom edition on the `hutao` branch. Treat HUTAO branding as intentional. Do not reintroduce `CC Switch`, `ccswitch.io`, official sponsor links, or upstream promotional parameters unless explicitly requested for compatibility notes. Keep fork-specific changes scoped and preserve existing user modifications.

## Session Startup Triage

If the user starts a new session in this repository without a clear task, do not inspect broadly or edit files yet. Ask the user what they want to do using a short Chinese menu:

```text
你想让我这次做哪类事情？

1. 定制 HUTAO 分支：实现或调整胡桃定制功能。
2. 同步上游技术更新：吸收 upstream 的修复/架构更新，同时保留 HUTAO 品牌和自定义。
3. 只看上游变化：总结 upstream 最近更新，不改文件。
4. 调试或验证当前工程：跑检查、看报错、验证应用行为。
5. 整理当前改动：审查 diff、跑验证、准备提交。
```

If the user gives a clear task, skip this menu and execute the task directly. If the user says "同步上游", "吃上游更新", "合并技术更新", or similar wording, use the upstream sync system below. If the user says "胡桃定制", "改 HUTAO", or similar wording, preserve fork-specific behavior and avoid upstream branding by default.

### Startup Branch Gate

Before starting any new task in this repository, check the current branch, worktree status, and upstream tracking state. If the current branch is not `hutao` and looks like a short-lived task branch, such as `codex/feat-*`, `codex/fix-*`, `codex/remove-*`, `codex/refactor-*`, `codex/chore-*`, or `codex/sync-upstream-*`, do not silently continue work on it.

Instead, tell the user which branch is active and ask whether the task on that branch has been resolved. If the user says it is resolved, close it out before starting the new task:

1. Run `git status` and inspect whether the worktree is clean.
2. If there are uncommitted changes, verify and commit them or ask the user what to do.
3. Switch to `hutao`.
4. Merge the completed task branch into `hutao`.
5. Delete the old task branch after a successful merge.
6. Start the new work from `hutao` on a fresh focused `codex/<task>` branch.

If the user says the current branch task is not resolved, or asks to continue related work on the same branch, record that choice and keep working there. If the branch has conflicts, failed verification, uncommitted unrelated changes, or any uncertainty about whether it should be merged, stop and ask before switching, merging, or deleting.

Also handle these startup edge cases before editing:

- If already on `hutao` but the worktree is dirty, ask whether those changes belong to the new task or are leftover work before creating a new branch.
- If on an unknown branch name such as `feature/foo`, explain the active branch and ask whether to continue there, switch to `hutao`, or create a fresh `codex/<task>` branch.
- If in detached HEAD, do not edit. Ask which branch to switch to or whether to create a branch.
- If the current task branch is ahead of, behind, or diverged from its remote tracking branch, explain the state before committing, rebasing, merging, pushing, or deleting.
- If a task branch has already been pushed but not merged into `hutao`, remind the user before starting unrelated work.

If the user selects option `1` ("定制 HUTAO 分支") without a concrete task, ask what they want to add, remove, fix, or refactor before inspecting broadly or editing files. After the user answers, classify the task and create the corresponding short-lived branch from `hutao`:

- `codex/feat-<slug>` for new HUTAO features or behavior additions.
- `codex/fix-<slug>` for bug fixes.
- `codex/remove-<slug>` for feature removals or de-scoping upstream behavior.
- `codex/refactor-<slug>` for structural changes that should preserve behavior.
- `codex/chore-<slug>` for maintenance that is neither feature nor bug fix.

When a task branch is complete, verified, and accepted by the user, it should be merged back into `hutao` and the old task branch should be deleted before starting an unrelated new task. If the user asks for a new unrelated task while still on a completed task branch, first close out the current branch with this sequence: check status, ensure verification has passed, commit if needed, switch to `hutao`, merge the task branch, then delete it after a successful merge. If there are uncommitted changes, incomplete verification, merge conflicts, or uncertainty about whether the task is accepted, stop and ask before merging or deleting anything.

### Task Boundary Checkpoint

After a distinct user-requested bug fix, feature, removal, or refactor reaches a working state, the agent MUST checkpoint before accepting additional scope on the same branch. A checkpoint means:

- state that the current requested item appears complete and list the verification that has passed or still needs to run;
- if the next user request is a different bug, feature, behavior change, or fork-policy change, do not silently continue on the same task branch;
- ask whether to close the current branch first, or recommend the default flow: commit current changes, switch to `hutao`, merge the task branch, delete the completed task branch, then create a new `codex/<task>` branch for the new request;
- if the user explicitly says to keep batching related follow-up fixes into the current branch, record that choice in the response and continue on the same branch;
- when in doubt about whether the new request is related enough for the same branch, treat it as a boundary and ask before editing.

This checkpoint is required even within one conversation. Do not rely on the user to notice that a task branch has drifted from the original branch name or scope.

### Closeout Gate

When the user indicates a task is fixed, accepted, ready to commit, or ready to move on, do not treat pushing the task branch as the end of branch lifecycle. First summarize:

- current branch and whether it is pushed;
- commit status and any uncommitted files;
- verification that passed, failed, was skipped, or is known to be unrelated;
- whether `docs/FORK_DELTA.md` was required and updated.

If the user confirms the task is resolved, recommend merging back to `hutao` and deleting the task branch. Before merging:

1. Ensure the worktree is clean or ask what to do with remaining changes.
2. Ensure required verification has passed, or clearly ask whether to proceed with known unrelated failures.
3. Switch to `hutao`.
4. Merge the task branch.
5. Confirm `hutao` contains the task commits.
6. Delete the local task branch after a successful merge.
7. Ask before deleting the remote branch if it has been pushed or has an open PR.

Do not merge or delete a branch with unresolved conflicts, failed relevant verification, uncommitted unrelated changes, or unclear user acceptance.

### Dirty Worktree And User Changes

Protect user work aggressively:

- Do not use `git add -A` in a mixed worktree unless the user explicitly says the entire worktree belongs to the task.
- Stage explicit files for the current task.
- Do not stash, reset, checkout, clean, overwrite, or delete user changes just to switch branches or merge.
- If generated files, logs, temp files, local config, or build artifacts appear, exclude them unless the user explicitly asks to track them.
- If changes appear in files the agent did not intentionally touch, inspect before staging and ask if ownership is unclear.

### Verification And Runtime Gate

Verification must match the risk of the change and be reported precisely:

- Do not call a task complete if relevant verification failed.
- If only targeted tests were run, say that targeted tests passed and full tests were not run.
- If full tests have known unrelated failures, list the failing suites or commands and say why they are considered unrelated.
- If a check is skipped because of environment, time, locks, missing tools, or known baseline failures, say exactly which command was skipped and why.
- If the Tauri dev app was started by the agent and blocks Rust tests, the agent may stop it for verification and should restart it afterward.
- If the Tauri dev app might be a user-owned interactive session, ask before stopping it.
- If switching branches or merging while a dev app is running could hot-reload different code, warn the user.

### Remote Safety

Before pushing, inspect tracking state. Do not force push unless the user explicitly requests it and understands the impact. If `git push` output is reported as an error by PowerShell, inspect the actual Git output before deciding whether the push failed. If the branch is behind or diverged, fetch and ask whether to rebase, merge, or stop.

## Upstream Sync System

Use `docs/FORK_DELTA.md` as the durable source of truth for how this fork absorbs upstream changes. The short version: `hutao` is the product branch, upstream is only a patch source, and HUTAO identity wins over upstream branding.

### Mandatory Fork Delta Updates

Any change that affects how HUTAO should absorb, reject, rewrite, or preserve upstream behavior MUST update `docs/FORK_DELTA.md` in the same task branch and the same pull request. This is required for, but not limited to:

- fork-specific provider import/export behavior, live config ownership, auth parsing, default/current provider semantics, or additive vs exclusive config rules;
- intentional removals, de-scoping, or non-restoration of upstream features, routes, dependencies, integrations, provider presets, UI surfaces, or promotional metadata;
- HUTAO-specific branding, links, release/about copy, icons, title text, repository URLs, or sponsor/promotion policy;
- compatibility or migration behavior that future upstream syncs could accidentally overwrite;
- guard tests or fork-clean rules added specifically to keep upstream changes from reintroducing removed or rewritten behavior.

If a code change touches these areas and no `docs/FORK_DELTA.md` update is needed, explicitly state why in the final response or PR notes. Do not commit or push a fork-affecting behavior change while leaving the fork delta undocumented.

### Branch Model

- `hutao`: long-lived HUTAO product branch.
- `upstream/main`: read-only view of the author's repository.
- `codex/sync-upstream-YYYYMMDD`: short-lived integration branch for each upstream sync.
- `codex/<task>`: short-lived branch for ordinary HUTAO feature additions, removals, fixes, and refactors.

Do not merge upstream directly into `hutao` without a sync branch and review pass.
Do not make ordinary code changes directly on `hutao`. Unless the user explicitly asks otherwise, switch from `hutao` to a focused `codex/<task>` branch before implementing HUTAO customization, bug fixes, feature removals, or refactors.

### Standard Sync Flow

Prefer this flow when the user asks to eat upstream bug fixes:

```powershell
git fetch upstream --tags
git switch hutao
git switch -c codex/sync-upstream-YYYYMMDD
git merge --no-commit --no-ff upstream/main
```

Resolve conflicts before committing. Keep the merge uncommitted until the fork-clean check and verification commands have run.

### Conflict Policy

- Prefer upstream for technical fixes: Rust backend logic, proxy behavior, database/deeplink/auth/usage services, provider compatibility, frontend form logic, types, tests, and build fixes.
- Prefer HUTAO for product identity: visible app name, README content, release notes, About links, website links, repository links, icons, title text, and promotion copy.
- Treat intentionally removed HUTAO functionality as fork-specific behavior. If HUTAO has deleted a feature, entry point, dependency, route, provider preset, UI surface, or integration that upstream still carries, do not restore it during upstream sync unless the user explicitly asks to bring it back. When adding, removing, rewriting, or preserving fork-specific behavior that affects future upstream sync decisions, record the decision in `docs/FORK_DELTA.md` and prefer adding a focused guard test or fork-clean rule so future syncs cannot silently reintroduce it.
- Provider presets need manual review. Technical fields such as base URLs, model IDs, context windows, API format, headers, and request bodies can be imported; `utm_*`, `aff=`, `ref=`, sponsor copy, `partnerPromotionKey`, and `isPartner: true` must be removed or explicitly approved for HUTAO.

### Fork-Clean Guard

After resolving an upstream sync, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check-fork-clean.ps1
```

The script scans newly added diff lines by default, so it catches fresh upstream branding/promotion noise without failing on historical changelog text. Use `-All` only for a deliberate full audit.

If the script fails, do not commit until each reported line is removed, rewritten for HUTAO, or explicitly accepted by the user.

### Verification Gate

For upstream syncs or provider/config changes, run the relevant checks before reporting completion:

```powershell
pnpm typecheck
pnpm test:unit
cd src-tauri
cargo fmt --check
cargo clippy
cargo test
```

If a check cannot be run, say exactly which command was skipped and why.

### Conflict Memory

Enable Git rerere in this checkout when maintaining the fork:

```powershell
git config rerere.enabled true
```

Rerere may replay previous conflict resolutions, but every replay still needs review against `docs/FORK_DELTA.md`.

## Project Structure & Module Organization

HUTAO Switch is a Tauri desktop app with a React/TypeScript frontend and Rust backend. Frontend code lives in `src/`: UI in `src/components`, hooks in `src/hooks`, API wrappers in `src/lib/api`, presets in `src/config`, and translations in `src/i18n/locales`. Backend commands, services, proxy logic, database code, and Tauri setup live in `src-tauri/src`; Rust integration tests are in `src-tauri/tests`. TypeScript tests are grouped under `tests/` (`components`, `hooks`, `lib`, `integration`, `utils`) with shared setup in `tests/setup*.ts` and MSW mocks in `tests/msw`. Assets are under `assets/`, `src/assets`, and `src/icons`.

## Build, Test, and Development Commands

- `pnpm install`: install dependencies from `pnpm-lock.yaml`.
- `pnpm dev`: run the full Tauri app.
- `pnpm dev:renderer`: run only the Vite renderer.
- `pnpm build` / `pnpm build:renderer`: build the Tauri app or renderer.
- `pnpm typecheck`: run strict TypeScript checks.
- `pnpm test:unit` / `pnpm test:unit:watch`: run Vitest once or in watch mode.
- `pnpm format` / `pnpm format:check`: format or verify frontend files with Prettier.
- `cd src-tauri && cargo fmt --check && cargo clippy && cargo test`: verify Rust code.

## Coding Style & Naming Conventions

Use strict TypeScript and the `@/*` alias for imports from `src`. Prefer functional React components, colocated helpers, and existing Radix/Tailwind patterns. Keep component files in PascalCase (`ProviderCard.tsx`), hooks as `useThing.ts`, and utilities in camelCase. Tauri command names should stay camelCase. Format frontend code with Prettier and Rust with `cargo fmt`.

## Testing Guidelines

Vitest runs in `jsdom` with Testing Library, jest-dom, and MSW. Name frontend tests `*.test.ts` or `*.test.tsx` and place them in the matching `tests/<area>/` folder. Add tests for user-facing behavior, data transforms, hooks, and backend command/service changes. Use `cargo test` for Rust paths such as proxy, database, providers, deeplink, and import/export.

## Commit & Pull Request Guidelines

Follow Conventional Commits seen in history, such as `feat(proxy): add request overrides`, `fix(ui): resolve display issue`, or `ci: add Windows ARM64 release support`. Keep commits and PRs focused on one issue. PRs should include a summary, linked issue when relevant, testing notes, screenshots for UI changes, and translation updates for user-facing text in `src/i18n/locales/en.json`, `zh.json`, `zh-TW.json`, and `ja.json`.

## Security & Configuration Tips

Do not commit API keys, tokens, local config directories, or generated build artifacts. Report vulnerabilities through `SECURITY.md`, not public issues. When changing proxy, auth, sync, or storage behavior, document migration or compatibility risks in the PR.
