# HUTAO Fork Delta

This file records HUTAO-specific behavior that should be preserved when merging
technical updates from upstream `cc-switch`.

## Fork Policy

- `hutao` is the product branch. Upstream is a patch source, not the product
  identity source.
- Preserve HUTAO branding and custom behavior unless the user explicitly asks to
  restore upstream behavior.
- During upstream sync, import technical fixes when compatible, but review
  provider presets and config import paths manually.

## OpenCode Provider Import

HUTAO treats OpenCode official `auth.json` API credentials as import sources,
not as live providers that remain owned by OpenCode after import.

When the user clicks "Import Current Config" for OpenCode:

- Prefer providers already present in `opencode.json.provider`.
- Exclude OAuth-style official auth entries from manual provider import.
- Convert `auth.json` API credentials into HUTAO-managed provider entries and
  write them into `opencode.json.provider` so imported providers behave like
  manually added providers.
- If an imported OpenCode provider has no current provider yet, initialize the
  first usable imported or restored provider as the current provider.
- In the provider list, OpenCode providers already present in live config should
  expose both "enable/use" and "remove" actions, matching Hermes-style additive
  config behavior.

Upstream changes touching OpenCode auth parsing, provider import, current
provider state, or live provider removal should be reviewed against this policy.

## Provider Empty State

When a supported tool has no providers and the tool itself is not installed,
HUTAO shows a tool-not-installed empty state with the same install action used by
the settings page. Once the tool is installed, the normal provider empty state is
shown again with import and add actions.

Upstream changes to provider empty states or tool install lifecycle UI should be
reviewed so this distinction is preserved.

## Repository Identity

HUTAO's public repository is `https://github.com/Awfp1314/HUTAO-Switch`.

User-facing repository links, release links, update metadata URLs, support links,
security advisory links, package metadata, and about/header links should point to
the HUTAO repository instead of upstream or legacy repository locations.

During upstream sync, preserve this repository identity unless the user
explicitly asks to point a specific compatibility note back to upstream.
