## Task 6 Report: Group `skills.sh` Search Results

### Scope
- Extended the Task 5 grouped library UI pattern to `skills.sh` search results only.
- Preserved keyed child install behavior so same-directory skills from different repositories still install the selected child.
- Kept repository discovery grouping behavior and tests intact.

### RED
- Added `groups skills.sh results by repository` to `tests/components/SkillsPageInstall.test.tsx`.
- Updated the existing same-directory cross-repo install regression to target grouped `skills.sh` rows and install the second expanded child.
- Ran:
  - `pnpm test:unit -- tests/components/SkillsPageInstall.test.tsx`
- Observed expected failure before implementation:
  - `installs the second skill when two results share the same directory`
  - `Unable to find an accessible element with the role "button" and name "skills.library.expand"`
- This confirmed the page still rendered flat `skills.sh` cards before the Task 6 code change.

### Implementation
- In `src/components/skills/SkillsPage.tsx`:
  - Added `SkillsShDiscoveryItem` to carry `installed` plus `installs`.
  - Normalized accumulated `skills.sh` results through `toDiscoverableSkillFromSkillsSh(...)`.
  - Built `skillsShGroups` via the existing `createSkillLibraryGroups(...)` helper with `source: "skillssh"`.
  - Replaced the flat `SkillCard` grid with grouped `SkillLibraryGroupRow` rows.
  - Reused existing Task 5 pieces:
    - `getDiscoveryGroupTitle(...)`
    - `DiscoverySkillListItem`
    - `handleInstall(key)`
    - `handleInstallGroup(...)`
  - Preserved the existing load-more button and powered-by footer after the grouped list.

### Regression Coverage
- Preserved and updated the shared-directory/different-repositories regression:
  - Expand the second repository group.
  - Install `Agent Browser B`.
  - Assert the install mutation receives:
    - `repoOwner = "owner-b"`
    - `repoName = "repo-b"`
    - `name = "Agent Browser B"`
- Adjusted pre-existing `skills.sh` tests that depended on child skills being visible before expansion so they assert the grouped repository row instead.

### GREEN
- Re-ran:
  - `pnpm test:unit -- tests/components/SkillsPageInstall.test.tsx`
- Result:
  - `Test Files  1 passed (1)`
  - `Tests  10 passed (10)`

### Verification
- Ran:
  - `git diff --check`
- Result:
  - no diff check errors

### Constraints Check
- No Rust, Tauri storage, commands, or persisted skill data changed.
- No HUTAO branding, upstream sync policy, provider behavior, or `docs/FORK_DELTA.md` changes.
- No new user-facing strings were introduced, so locale files did not require updates.

### Files Changed
- `src/components/skills/SkillsPage.tsx`
- `tests/components/SkillsPageInstall.test.tsx`
- `.superpowers/sdd/task-6-report.md`
