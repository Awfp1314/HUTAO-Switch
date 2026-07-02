# Skill Library Groups Design

## Goal

Change every skills browsing and management surface from a flat skill list into a library-first view: one visible row or card per GitHub skill library, expandable to show and operate on individual child skills.

## User Problem

When a GitHub skill library contains many skills, adding that library makes every child skill appear as a top-level item. The installed skills list becomes noisy, and users cannot reason about or operate on the library as a unit. The desired model is:

- Add skill library A.
- Lists show skill library A as the top-level item.
- Expanding A reveals its child skills.
- The library row can be enabled for different AI agent platforms.
- Expanded child skills can still be enabled, installed, updated, or removed individually.

## Scope

In scope:

- Installed skills management in `src/components/skills/UnifiedSkillsPanel.tsx`.
- Configured repository discovery in `src/components/skills/SkillsPage.tsx`.
- `skills.sh` search results in `src/components/skills/SkillsPage.tsx`.
- Repository management skill counts in `src/components/skills/RepoManagerPanel.tsx`.
- Shared grouping and status utilities for installed, discoverable, and `skills.sh` skill shapes.
- Focused unit and component tests for grouping, installation routing, expansion, and agent toggles.

Out of scope:

- Rust storage changes.
- Tauri API changes.
- Skill data migration.
- Changing how repositories are added or removed.
- Changing HUTAO branding, upstream sync policy, or provider behavior.

`docs/FORK_DELTA.md` does not need an update for this feature because it is a HUTAO UI improvement and does not change how this fork should absorb, reject, rewrite, or preserve upstream behavior.

## Current Context

The frontend currently receives flat arrays:

- `InstalledSkill[]` from `useInstalledSkills()`.
- `DiscoverableSkill[]` from `useDiscoverableSkills()`.
- `SkillsShDiscoverableSkill[]` from `useSearchSkillsSh()`.

Each skill already carries enough source metadata for frontend grouping:

- `repoOwner`
- `repoName`
- `repoBranch`
- `directory`
- `key`

Installed skills also carry per-agent enablement in `apps`.

## Chosen Approach

Use a frontend grouping layer instead of adding a backend skill-library entity.

This keeps the change smaller and avoids storage compatibility risk. A shared utility will convert flat skill arrays into `SkillLibraryGroup` objects, then the relevant pages can render groups consistently. The backend can keep storing skills as individual skills.

Rejected alternatives:

- Backend library entity: cleaner long-term model, but too much scope for this UI-focused change.
- Per-page `groupBy` code: faster initially, but creates duplicate logic across installed, repository discovery, and `skills.sh`.

## Grouping Model

Group key rules:

1. If a skill has `repoOwner` and `repoName`, group by lowercased `repoOwner/repoName#branch`, where branch defaults to `main`.
2. If a skill has no repository metadata, group it into a local library group.
3. `skills.sh` results use the same repository key rules as configured repository results.

The group model should include:

- Stable `id`.
- Display `name`.
- Optional `repoOwner`, `repoName`, and `repoBranch`.
- `source`: configured repository, `skills.sh`, or local.
- Child skills.
- Skill count.
- Installed aggregate state: none, partial, all.
- Update aggregate state where update information exists.
- Agent aggregate state for installed groups: enabled, disabled, or mixed per app.

## Installed Skills Behavior

The installed page shows top-level library rows by default.

Each library row includes:

- Expand or collapse button.
- Library name such as `obra/superpowers`.
- Skill count.
- Branch or local source metadata.
- Aggregate update indicator when one or more child skills has an update.
- Agent toggles for the supported skills platforms.
- Library-level action buttons where applicable.

Expanding the row shows child skills. Child rows keep the current behavior:

- Show skill name and description.
- Open README when available.
- Show update status and update one skill.
- Toggle one skill for one agent.
- Uninstall one skill.

Library-level agent toggle behavior:

- If all child skills are enabled for an agent, the library toggle shows enabled.
- If no child skills are enabled for an agent, the library toggle shows disabled.
- If only some child skills are enabled, the library toggle shows mixed.
- Clicking a library toggle changes all child skills in that library to the clicked target state.
- After child-level changes, the library aggregate state recomputes automatically.

## Discovery Behavior

Configured repository discovery and `skills.sh` search both show library groups instead of flat skill cards.

Each discovery library row includes:

- Expand or collapse button.
- Repository name.
- Branch.
- Skill count.
- Aggregate install state: not installed, partially installed, or installed.
- Bulk install action when there are uninstalled child skills.

Expanding a discovery library shows child skills. Child rows keep these operations:

- View README when available.
- Install one skill.
- If already installed, show installed state and route uninstall guidance to the main installed panel as current behavior does.

Bulk install behavior:

- The library-level install action installs every uninstalled child skill in the group.
- Already installed child skills are skipped.
- Failures should be reported with the existing skill install error formatting.
- The user should still be able to install a single child skill from the expanded view.

For `skills.sh`, loading more results appends to the accumulated flat result list, then the grouped view recomputes. If new results belong to an already visible repository group, they appear under that existing group.

## Repository Manager Behavior

Repository management remains focused on adding and removing repository sources.

The visible repository rows keep the existing owner/name, branch, open, and delete controls. Skill counts should use the same grouping/counting logic where practical so counts match discovery behavior.

## UI Structure

Prefer reusable components over duplicating row markup in each page:

- A shared grouping utility under `src/components/skills` or `src/utils`.
- A reusable library list or row component for the grouped shell.
- Installed-specific child row behavior can stay in `UnifiedSkillsPanel.tsx` if extraction would make the first implementation harder to review.
- Discovery-specific child row behavior can replace or wrap the current `SkillCard` behavior.

The UI should stay consistent with existing HUTAO surfaces:

- Compact rows for management surfaces.
- No marketing layout.
- Existing app icons and `AppToggleGroup` visual language.
- No new decorative visual theme.

## Error Handling

Installed page:

- Batch agent toggles should attempt each child skill toggle.
- If any child toggle fails, show an error toast and leave React Query invalidation to refresh the final state.

Discovery page:

- Bulk install should install uninstalled child skills only.
- If a child install fails, report the formatted error and continue only if the implementation can do so without hiding failures.
- The final toast should state how many skills were installed when one or more succeeded.

Search and grouping:

- Missing repository metadata should not crash rendering.
- Local or unknown-source skills fall back to the local library group.

## Testing

Add tests before implementation.

Utility tests:

- Groups skills with the same owner, repo, and branch into one library.
- Separates the same owner/repo on different branches.
- Groups skills without repository metadata into the local group.
- Computes installed state as none, partial, and all.
- Computes agent state as enabled, disabled, and mixed.
- Merges `skills.sh` results from the same repository into one group after pagination.

Installed panel component tests:

- The default installed view shows one repository/library row instead of every child skill as a top-level row.
- Expanding a library reveals child skills.
- Clicking a library-level agent toggle calls the toggle mutation for each child skill in that group.
- Child-level toggles still call the toggle mutation for only that child skill.

Discovery page component tests:

- Configured repository discovery shows library groups instead of flat cards.
- Expanding a repository group reveals child skills.
- Installing the second child skill routes the correct skill object to `useInstallSkill`.
- `skills.sh` results are grouped by repository.
- `skills.sh` results with shared directories but different repositories still install the correct selected child skill.

Verification commands:

- `pnpm test:unit -- tests/components/UnifiedSkillsPanel.test.tsx tests/components/SkillsPageInstall.test.tsx`
- Add and run the new utility test file directly.
- `pnpm typecheck`
- Run full `pnpm test:unit` if time and baseline allow.
