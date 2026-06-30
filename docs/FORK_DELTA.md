# HUTAO Fork Delta

This file is the source of truth for keeping HUTAO Switch customized while still taking upstream bug fixes from `farion1231/cc-switch`.

## Product Line

- `hutao` is the product branch. Treat HUTAO Switch as the final product, not as a temporary patch on top of upstream.
- `upstream/main` is a patch source. It can provide bug fixes, provider logic, tests, and platform support, but it is not allowed to overwrite HUTAO identity.
- Use short-lived sync branches named `codex/sync-upstream-YYYYMMDD` for upstream integration work.
- Use short-lived task branches named `codex/<task>` for ordinary HUTAO feature additions, removals, fixes, and refactors. Do not make ordinary code changes directly on `hutao` unless the user explicitly asks for that.

## Protected HUTAO Decisions

Do not reintroduce these into product files unless the user explicitly asks for compatibility notes:

- `CC Switch` as the visible product name.
- `ccswitch.io` as an official website link.
- `farion1231/cc-switch` as the displayed repository for this fork.
- Upstream official-channel warning blocks, release marketing, GitHub ranking banners, or sponsor sections.
- Tracking, referral, and affiliate parameters such as `utm_*`, `aff=`, and `ref=` on provider or website URLs.
- Provider promotion fields that create commercial badges or banners, including `partnerPromotionKey` and `isPartner: true`, unless the user explicitly approves that provider promotion for HUTAO.

## Removed Functionality Guard

HUTAO may intentionally remove upstream functionality. Treat those removals as fork-specific behavior, not as missing upstream code. During upstream sync, do not restore a removed feature, entry point, dependency, route, provider preset, UI surface, or integration unless the user explicitly asks to bring it back.

When removing functionality that upstream may continue to carry, add one or more exact markers here using this format:

```text
- fork-clean-forbid: Exact feature marker or string
```

`scripts/check-fork-clean.ps1` treats each marker as a literal string and fails if a future diff or untracked file reintroduces it outside exempt governance files. Prefer markers that are stable and specific, such as a route id, provider id, component name, translation key, package name, or distinctive UI label.

## Safe To Absorb From Upstream

These updates are normally safe to merge after review:

- Backend bug fixes in proxy, database, deeplink, auth, usage, and provider services.
- Frontend behavior fixes, type updates, hooks, and form logic.
- Tests that cover imported behavior.
- Provider technical configuration such as base URLs, model IDs, context windows, API formats, request body shape, and compatibility flags.
- Build, CI, and packaging fixes that do not restore upstream branding or release channels.

## High-Review Areas

Review these files and folders manually during every upstream sync:

- `README*.md`, `CHANGELOG.md`, and `docs/release-notes/**`.
- `src/App.tsx` and `src/components/settings/AboutSection.tsx`.
- `src/config/*ProviderPresets.ts`.
- `src/i18n/locales/*.json`.
- `assets/partners/**`, `src/assets/**`, and provider icon metadata.
- `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json` version/name fields.

## Standard Upstream Sync Flow

Use this repeatable flow when eating upstream fixes:

```powershell
git fetch upstream --tags
git switch hutao
git switch -c codex/sync-upstream-YYYYMMDD
git merge --no-commit --no-ff upstream/main
```

Resolve conflicts with this policy:

- Prefer upstream for technical bug fixes, tests, schema changes, and provider compatibility logic.
- Prefer HUTAO for branding, README content, release notes, About links, title text, visible repository links, and promotion copy.
- For provider presets, keep technical fields but strip or rewrite affiliate URLs, sponsor badges, and partner promotion fields.

For non-sync HUTAO work, start from `hutao` and create a focused task branch before editing:

```powershell
git switch hutao
git switch -c codex/<task>
```

Use this for feature additions, feature removals, bug fixes, and refactors unless the user explicitly asks to work on the current branch.

Before committing the sync, run:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check-fork-clean.ps1
pnpm typecheck
pnpm test:unit
cd src-tauri
cargo fmt --check
cargo clippy
cargo test
```

The fork-clean check scans newly added diff lines by default, so historical changelog wording does not block a sync. Use `-All` only for a full audit; it may report old upstream history that is already documented.

## Git Conflict Memory

Enable rerere locally so repeated upstream conflicts become cheaper:

```powershell
git config rerere.enabled true
```

This setting is local to the checkout. It should not replace review; it only replays conflict resolutions that still need to be inspected.
