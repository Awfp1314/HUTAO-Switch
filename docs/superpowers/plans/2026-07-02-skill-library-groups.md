# Skill Library Groups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace flat skill lists with expandable skill-library groups across installed skills, configured repository discovery, and `skills.sh` search.

**Architecture:** Add a frontend-only grouping utility that converts flat skill arrays into repository/library groups. Reuse a compact expandable group row shell across installed and discovery surfaces, while keeping installed-specific and discovery-specific child row actions close to their owning pages.

**Tech Stack:** React 18, TypeScript, Vitest, Testing Library, TanStack Query hooks, existing Radix/Tailwind UI primitives.

## Global Constraints

- Do not change Rust storage, Tauri commands, or persisted skill data.
- Do not change HUTAO branding, upstream sync policy, provider behavior, or `docs/FORK_DELTA.md`.
- Use existing app icons and supported skills app IDs from `SKILLS_APP_IDS`.
- Write failing tests before production code for each behavior change.
- Keep user-facing strings translated in `src/i18n/locales/en.json`, `zh.json`, `zh-TW.json`, and `ja.json`.
- Stage explicit files only; do not use `git add -A`.

---

## File Structure

- Create `src/components/skills/skillLibraryGroups.ts`: pure grouping, install-key, aggregate install state, aggregate app state, and `skills.sh` normalization helpers.
- Create `tests/components/skillLibraryGroups.test.ts`: unit tests for grouping and aggregate state.
- Modify `src/components/common/AppToggleGroup.tsx`: allow boolean or mixed aggregate values while keeping existing child-toggle API.
- Create `tests/components/AppToggleGroup.test.tsx`: component tests for mixed aggregate click behavior.
- Create `src/components/skills/SkillLibraryGroupRow.tsx`: compact expandable shell for one library group.
- Create `tests/components/SkillLibraryGroupRow.test.tsx`: component tests for collapsed and expanded child rendering.
- Modify `src/components/skills/UnifiedSkillsPanel.tsx`: render installed groups and support library-level app toggles.
- Modify `tests/components/UnifiedSkillsPanel.test.tsx`: cover installed group rendering, expansion, and group app toggles.
- Modify `src/components/skills/SkillsPage.tsx`: render grouped configured repository discovery and grouped `skills.sh` results.
- Modify `tests/components/SkillsPageInstall.test.tsx`: cover grouped discovery, grouped `skills.sh`, and correct child install routing.
- Modify `src/components/skills/RepoManagerPanel.tsx`: align repository skill counts with shared grouping helpers.
- Modify locale files under `src/i18n/locales/`: add library labels and status strings.

---

### Task 1: Skill Library Grouping Utility

**Files:**
- Create: `src/components/skills/skillLibraryGroups.ts`
- Create: `tests/components/skillLibraryGroups.test.ts`

**Interfaces:**
- Exports `createSkillLibraryGroups<TSkill>()`.
- Exports `getSkillInstallKey(skill)`.
- Exports `toDiscoverableSkillFromSkillsSh(skill)`.
- Consumes skill-like values with `directory`, optional repository metadata, optional `installed`, optional `apps`, and optional `installs`.

- [ ] **Step 1: Write the failing utility tests**

Create `tests/components/skillLibraryGroups.test.ts` with:

```ts
import { describe, expect, it } from "vitest";

import {
  createSkillLibraryGroups,
  getSkillInstallKey,
  toDiscoverableSkillFromSkillsSh,
} from "@/components/skills/skillLibraryGroups";

const makeSkill = (overrides = {}) => ({
  key: "alpha:owner-a:repo-a",
  name: "Alpha",
  directory: "skills/alpha",
  repoOwner: "Owner-A",
  repoName: "Repo-A",
  repoBranch: "main",
  installed: false,
  apps: {
    claude: false,
    codex: false,
    gemini: false,
    opencode: false,
    hermes: false,
  },
  ...overrides,
});

describe("skillLibraryGroups", () => {
  it("groups skills from the same owner, repo, and branch", () => {
    const groups = createSkillLibraryGroups(
      [
        makeSkill({ key: "alpha:owner-a:repo-a", name: "Alpha" }),
        makeSkill({ key: "beta:owner-a:repo-a", name: "Beta", directory: "beta" }),
      ],
      { source: "repository", getInstalled: (skill) => skill.installed },
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      id: "repo:owner-a/repo-a#main",
      name: "Owner-A/Repo-A",
      repoOwner: "Owner-A",
      repoName: "Repo-A",
      repoBranch: "main",
      source: "repository",
      skillCount: 2,
      installedState: "none",
    });
    expect(groups[0].skills.map((skill) => skill.name)).toEqual(["Alpha", "Beta"]);
  });

  it("separates the same repository on different branches", () => {
    const groups = createSkillLibraryGroups(
      [
        makeSkill({ repoBranch: "main" }),
        makeSkill({ key: "alpha:owner-a:repo-a-dev", repoBranch: "dev" }),
      ],
      { source: "repository", getInstalled: (skill) => skill.installed },
    );

    expect(groups.map((group) => group.id)).toEqual([
      "repo:owner-a/repo-a#main",
      "repo:owner-a/repo-a#dev",
    ]);
  });

  it("groups skills without repository metadata into the local group", () => {
    const groups = createSkillLibraryGroups(
      [
        makeSkill({
          key: "local",
          name: "Local Skill",
          repoOwner: undefined,
          repoName: undefined,
          repoBranch: undefined,
        }),
      ],
      { source: "repository", getInstalled: (skill) => skill.installed },
    );

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      id: "local:skills",
      name: "Local Skills",
      source: "local",
      skillCount: 1,
    });
  });

  it("computes installed aggregate state", () => {
    const none = createSkillLibraryGroups(
      [makeSkill({ installed: false }), makeSkill({ key: "beta", installed: false })],
      { source: "repository", getInstalled: (skill) => skill.installed },
    )[0];
    const partial = createSkillLibraryGroups(
      [makeSkill({ installed: true }), makeSkill({ key: "beta", installed: false })],
      { source: "repository", getInstalled: (skill) => skill.installed },
    )[0];
    const all = createSkillLibraryGroups(
      [makeSkill({ installed: true }), makeSkill({ key: "beta", installed: true })],
      { source: "repository", getInstalled: (skill) => skill.installed },
    )[0];

    expect(none.installedState).toBe("none");
    expect(partial.installedState).toBe("partial");
    expect(all.installedState).toBe("all");
  });

  it("computes app aggregate state", () => {
    const group = createSkillLibraryGroups(
      [
        makeSkill({ apps: { claude: true, codex: true, gemini: false, opencode: false, hermes: false } }),
        makeSkill({
          key: "beta",
          apps: { claude: true, codex: false, gemini: false, opencode: false, hermes: false },
        }),
      ],
      {
        source: "repository",
        getInstalled: () => true,
        getApps: (skill) => skill.apps,
        appIds: ["claude", "codex", "gemini"],
      },
    )[0];

    expect(group.appStates).toEqual({
      claude: "enabled",
      codex: "mixed",
      gemini: "disabled",
    });
  });

  it("normalizes skills.sh results and keeps repository identity in install keys", () => {
    const skill = toDiscoverableSkillFromSkillsSh({
      key: "agent-browser:owner-b:repo-b",
      name: "Agent Browser",
      directory: "agent-browser",
      repoOwner: "owner-b",
      repoName: "repo-b",
      repoBranch: "main",
      installs: 25,
      readmeUrl: "https://example.com/readme",
    });

    expect(skill).toMatchObject({
      key: "agent-browser:owner-b:repo-b",
      name: "Agent Browser",
      directory: "agent-browser",
      repoOwner: "owner-b",
      repoName: "repo-b",
      repoBranch: "main",
      readmeUrl: "https://example.com/readme",
    });
    expect(getSkillInstallKey(skill)).toBe("agent-browser:owner-b:repo-b");
  });
});
```

- [ ] **Step 2: Run the utility tests and verify RED**

Run:

```powershell
pnpm test:unit -- tests/components/skillLibraryGroups.test.ts
```

Expected: FAIL because `src/components/skills/skillLibraryGroups.ts` does not exist.

- [ ] **Step 3: Implement the grouping utility**

Create `src/components/skills/skillLibraryGroups.ts`:

```ts
import type {
  DiscoverableSkill,
  SkillApps,
  SkillsShDiscoverableSkill,
} from "@/lib/api/skills";
import type { AppId } from "@/lib/api/types";

export type SkillLibrarySource = "repository" | "skillssh" | "local";
export type AggregateInstallState = "none" | "partial" | "all";
export type AppAggregateState = "enabled" | "disabled" | "mixed";

export interface SkillLibrarySkillLike {
  key?: string;
  id?: string;
  name: string;
  description?: string;
  directory: string;
  repoOwner?: string;
  repoName?: string;
  repoBranch?: string;
  installed?: boolean;
  apps?: Partial<Record<AppId, boolean>>;
  installs?: number;
}

export interface SkillLibraryGroup<TSkill extends SkillLibrarySkillLike> {
  id: string;
  name: string;
  repoOwner?: string;
  repoName?: string;
  repoBranch: string;
  source: SkillLibrarySource;
  skills: TSkill[];
  skillCount: number;
  installedState: AggregateInstallState;
  appStates?: Partial<Record<AppId, AppAggregateState>>;
  hasUpdate: boolean;
}

export interface CreateSkillLibraryGroupsOptions<
  TSkill extends SkillLibrarySkillLike,
> {
  source: Exclude<SkillLibrarySource, "local">;
  getInstalled?: (skill: TSkill) => boolean;
  getApps?: (skill: TSkill) => Partial<Record<AppId, boolean>> | SkillApps | undefined;
  appIds?: readonly AppId[];
  hasUpdate?: (skill: TSkill) => boolean;
}

const DEFAULT_BRANCH = "main";
const LOCAL_GROUP_ID = "local:skills";
const LOCAL_GROUP_NAME = "Local Skills";

const normalize = (value: string) => value.trim().toLowerCase();

export function getSkillInstallName(directory: string): string {
  return directory.split(/[/\\]/).pop()?.toLowerCase() || directory.toLowerCase();
}

export function getSkillInstallKey(
  skill: Pick<SkillLibrarySkillLike, "directory" | "repoOwner" | "repoName">,
): string {
  const owner = skill.repoOwner?.toLowerCase() || "";
  const name = skill.repoName?.toLowerCase() || "";
  return `${getSkillInstallName(skill.directory)}:${owner}:${name}`;
}

export function getSkillLibraryId(skill: SkillLibrarySkillLike): string {
  if (skill.repoOwner && skill.repoName) {
    const owner = normalize(skill.repoOwner);
    const name = normalize(skill.repoName);
    const branch = normalize(skill.repoBranch || DEFAULT_BRANCH);
    return `repo:${owner}/${name}#${branch}`;
  }
  return LOCAL_GROUP_ID;
}

export function getSkillLibraryName(skill: SkillLibrarySkillLike): string {
  if (skill.repoOwner && skill.repoName) {
    return `${skill.repoOwner}/${skill.repoName}`;
  }
  return LOCAL_GROUP_NAME;
}

export function getSkillLibraryBranch(skill: SkillLibrarySkillLike): string {
  return skill.repoBranch || DEFAULT_BRANCH;
}

function getInstalledState(installedCount: number, total: number): AggregateInstallState {
  if (total === 0 || installedCount === 0) return "none";
  if (installedCount === total) return "all";
  return "partial";
}

function getAppState(enabledCount: number, total: number): AppAggregateState {
  if (total === 0 || enabledCount === 0) return "disabled";
  if (enabledCount === total) return "enabled";
  return "mixed";
}

export function createSkillLibraryGroups<TSkill extends SkillLibrarySkillLike>(
  skills: readonly TSkill[],
  options: CreateSkillLibraryGroupsOptions<TSkill>,
): SkillLibraryGroup<TSkill>[] {
  const groups = new Map<string, SkillLibraryGroup<TSkill>>();

  for (const skill of skills) {
    const id = getSkillLibraryId(skill);
    const isLocal = id === LOCAL_GROUP_ID;
    const existing = groups.get(id);
    const group =
      existing ??
      ({
        id,
        name: getSkillLibraryName(skill),
        repoOwner: skill.repoOwner,
        repoName: skill.repoName,
        repoBranch: getSkillLibraryBranch(skill),
        source: isLocal ? "local" : options.source,
        skills: [],
        skillCount: 0,
        installedState: "none",
        hasUpdate: false,
      } satisfies SkillLibraryGroup<TSkill>);

    group.skills.push(skill);
    group.skillCount = group.skills.length;
    groups.set(id, group);
  }

  return Array.from(groups.values()).map((group) => {
    const installedCount = options.getInstalled
      ? group.skills.filter(options.getInstalled).length
      : 0;
    const appStates = options.getApps && options.appIds
      ? Object.fromEntries(
          options.appIds.map((app) => {
            const enabledCount = group.skills.filter((skill) => {
              const apps = options.getApps?.(skill);
              return Boolean(apps?.[app]);
            }).length;
            return [app, getAppState(enabledCount, group.skills.length)];
          }),
        )
      : undefined;

    return {
      ...group,
      installedState: options.getInstalled
        ? getInstalledState(installedCount, group.skills.length)
        : "none",
      appStates,
      hasUpdate: options.hasUpdate
        ? group.skills.some((skill) => options.hasUpdate?.(skill))
        : false,
    };
  });
}

export function toDiscoverableSkillFromSkillsSh(
  skill: SkillsShDiscoverableSkill,
): DiscoverableSkill {
  return {
    key: skill.key,
    name: skill.name,
    description: "",
    directory: skill.directory,
    repoOwner: skill.repoOwner,
    repoName: skill.repoName,
    repoBranch: skill.repoBranch,
    readmeUrl: skill.readmeUrl,
  };
}
```

- [ ] **Step 4: Run the utility tests and verify GREEN**

Run:

```powershell
pnpm test:unit -- tests/components/skillLibraryGroups.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit Task 1**

Run:

```powershell
git add -- src/components/skills/skillLibraryGroups.ts tests/components/skillLibraryGroups.test.ts
git commit -m "feat(skills): add library grouping utility"
```

---

### Task 2: Mixed-State Agent Toggle Support

**Files:**
- Modify: `src/components/common/AppToggleGroup.tsx`
- Create: `tests/components/AppToggleGroup.test.tsx`

**Interfaces:**
- `AppToggleGroup` continues to call `onToggle(app, enabledBoolean)`.
- `apps` values can be `boolean`, `"mixed"`, or `undefined`.
- Clicking `"mixed"` targets `true`.

- [ ] **Step 1: Write the failing mixed-toggle tests**

Create `tests/components/AppToggleGroup.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AppToggleGroup } from "@/components/common/AppToggleGroup";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("AppToggleGroup", () => {
  it("clicks mixed aggregate state to enabled", async () => {
    const onToggle = vi.fn();

    render(
      <TooltipProvider>
        <AppToggleGroup
          apps={{ codex: "mixed" }}
          appIds={["codex"]}
          onToggle={onToggle}
        />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Codex" }));

    expect(onToggle).toHaveBeenCalledWith("codex", true);
  });

  it("clicks enabled state to disabled", async () => {
    const onToggle = vi.fn();

    render(
      <TooltipProvider>
        <AppToggleGroup
          apps={{ codex: true }}
          appIds={["codex"]}
          onToggle={onToggle}
        />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Codex" }));

    expect(onToggle).toHaveBeenCalledWith("codex", false);
  });
});
```

- [ ] **Step 2: Run AppToggleGroup tests and verify RED**

Run:

```powershell
pnpm test:unit -- tests/components/AppToggleGroup.test.tsx
```

Expected: FAIL because `AppToggleGroup` does not accept `"mixed"` values and mixed click behavior is not implemented.

- [ ] **Step 3: Update `AppToggleGroup`**

Replace `src/components/common/AppToggleGroup.tsx` with:

```tsx
import React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AppId } from "@/lib/api/types";
import { APP_IDS, APP_ICON_MAP } from "@/config/appConfig";

export type AppToggleState = boolean | "mixed" | undefined;

interface AppToggleGroupProps {
  apps: Partial<Record<AppId, AppToggleState>>;
  onToggle: (app: AppId, enabled: boolean) => void;
  appIds?: AppId[];
}

export const AppToggleGroup: React.FC<AppToggleGroupProps> = ({
  apps,
  onToggle,
  appIds = APP_IDS,
}) => {
  return (
    <div className="flex items-center gap-1.5 flex-shrink-0">
      {appIds.map((app) => {
        const { label, icon, activeClass } = APP_ICON_MAP[app];
        const state = apps[app];
        const enabled = state === true;
        const mixed = state === "mixed";
        const nextEnabled = enabled ? false : true;
        return (
          <Tooltip key={app}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onToggle(app, nextEnabled)}
                aria-label={label}
                aria-pressed={enabled}
                data-state={mixed ? "mixed" : enabled ? "on" : "off"}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all ${
                  enabled
                    ? activeClass
                    : mixed
                      ? "opacity-100 bg-muted text-foreground ring-1 ring-border-default hover:bg-muted/80"
                      : "opacity-35 hover:opacity-70"
                }`}
              >
                {icon}
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>
                {label}
                {enabled ? " ✓" : ""}
              </p>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
};
```

- [ ] **Step 4: Run AppToggleGroup tests and verify GREEN**

Run:

```powershell
pnpm test:unit -- tests/components/AppToggleGroup.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 2**

Run:

```powershell
git add -- src/components/common/AppToggleGroup.tsx tests/components/AppToggleGroup.test.tsx
git commit -m "feat(skills): support mixed app toggle state"
```

---

### Task 3: Reusable Library Group Row Shell

**Files:**
- Create: `src/components/skills/SkillLibraryGroupRow.tsx`
- Create: `tests/components/SkillLibraryGroupRow.test.tsx`

**Interfaces:**
- Consumes display data and render slots.
- Does not know about installed or discovery mutations.
- Renders children only when expanded so collapsed child skills are absent from the accessibility tree.

- [ ] **Step 1: Write the failing shell component test**

Create `tests/components/SkillLibraryGroupRow.test.tsx`:

```tsx
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SkillLibraryGroupRow } from "@/components/skills/SkillLibraryGroupRow";

const RowHarness = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <SkillLibraryGroupRow
      title="owner-a/repo-a"
      subtitle="Branch: main"
      countLabel="2"
      statusLabel="Partially installed"
      expanded={expanded}
      expandLabel="Expand skill library"
      collapseLabel="Collapse skill library"
      onExpandedChange={setExpanded}
      actions={<button type="button">Action</button>}
    >
      <div>Child Skill</div>
    </SkillLibraryGroupRow>
  );
};

describe("SkillLibraryGroupRow", () => {
  it("renders children only while expanded", async () => {
    render(<RowHarness />);

    expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
    expect(screen.queryByText("Child Skill")).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Expand skill library" }),
    );
    expect(screen.getByText("Child Skill")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Collapse skill library" }),
    );
    expect(screen.queryByText("Child Skill")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run shell component test and verify RED**

Run:

```powershell
pnpm test:unit -- tests/components/SkillLibraryGroupRow.test.tsx
```

Expected: FAIL because `SkillLibraryGroupRow` does not exist.

- [ ] **Step 3: Add the shell component**

Create `src/components/skills/SkillLibraryGroupRow.tsx`:

```tsx
import React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SkillLibraryGroupRowProps {
  title: string;
  subtitle?: string;
  countLabel: string;
  statusLabel?: string;
  statusClassName?: string;
  expanded: boolean;
  expandLabel: string;
  collapseLabel: string;
  onExpandedChange: (expanded: boolean) => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
  isLast?: boolean;
}

export const SkillLibraryGroupRow: React.FC<SkillLibraryGroupRowProps> = ({
  title,
  subtitle,
  countLabel,
  statusLabel,
  statusClassName,
  expanded,
  expandLabel,
  collapseLabel,
  onExpandedChange,
  actions,
  children,
  isLast,
}) => {
  const toggleLabel = expanded ? collapseLabel : expandLabel;

  return (
    <div className={!isLast ? "border-b border-border-default" : ""}>
      <div className="group flex items-center gap-3 px-4 py-3 hover:bg-muted/50 transition-colors">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 flex-shrink-0"
          aria-label={toggleLabel}
          title={toggleLabel}
          onClick={() => onExpandedChange(!expanded)}
        >
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </Button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm text-foreground truncate">
              {title}
            </span>
            <Badge
              variant="outline"
              className="shrink-0 text-[10px] px-1.5 py-0 h-4 border-border-default"
            >
              {countLabel}
            </Badge>
            {statusLabel && (
              <Badge
                variant="outline"
                className={`shrink-0 text-[10px] px-1.5 py-0 h-4 ${statusClassName || ""}`}
              >
                {statusLabel}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-muted-foreground truncate" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex-shrink-0 flex items-center gap-2">{actions}</div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-border-default bg-background/35">
          {children}
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 4: Run shell component test and verify GREEN**

Run:

```powershell
pnpm test:unit -- tests/components/SkillLibraryGroupRow.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 3**

Run:

```powershell
git add -- src/components/skills/SkillLibraryGroupRow.tsx tests/components/SkillLibraryGroupRow.test.tsx
git commit -m "feat(skills): add library group row shell"
```

---

### Task 4: Installed Skills Grouped View

**Files:**
- Modify: `src/components/skills/UnifiedSkillsPanel.tsx`
- Modify: `tests/components/UnifiedSkillsPanel.test.tsx`
- Modify: `src/components/common/AppToggleGroup.tsx`
- Create: `src/components/skills/SkillLibraryGroupRow.tsx`

**Interfaces:**
- Consumes `createSkillLibraryGroups()`.
- Library-level agent toggle calls the existing `useToggleSkillApp()` mutation for each child skill that needs the target state.
- Child skill rows keep the existing `InstalledSkillListItem` behavior.

- [ ] **Step 1: Write RED tests for installed grouping**

Modify `tests/components/UnifiedSkillsPanel.test.tsx` so the skills mock is configurable:

```ts
let installedSkillsMock: InstalledSkill[] = [];

vi.mock("@/hooks/useSkills", () => ({
  useInstalledSkills: () => ({
    data: installedSkillsMock,
    isLoading: false,
  }),
  // keep the rest of the existing mocked hooks unchanged
}));
```

Add this helper near the existing mocks:

```ts
import type { InstalledSkill } from "@/lib/api/skills";

const makeInstalledSkill = (
  overrides: Partial<InstalledSkill> = {},
): InstalledSkill => ({
  id: "skill-alpha",
  name: "Skill Alpha",
  description: "Alpha description",
  directory: "alpha",
  repoOwner: "owner-a",
  repoName: "repo-a",
  repoBranch: "main",
  readmeUrl: "https://example.com/alpha",
  apps: {
    claude: true,
    codex: false,
    gemini: false,
    opencode: false,
    openclaw: false,
    hermes: false,
  },
  installedAt: 1,
  updatedAt: 1,
  ...overrides,
});
```

In the existing `beforeEach`, add:

```ts
installedSkillsMock = [];
```

Add these tests:

```ts
it("shows a repository row by default and reveals child skills when expanded", async () => {
  installedSkillsMock = [
    makeInstalledSkill({ id: "skill-alpha", name: "Skill Alpha", directory: "alpha" }),
    makeInstalledSkill({ id: "skill-beta", name: "Skill Beta", directory: "beta" }),
  ];

  render(
    <UnifiedSkillsPanel
      onOpenDiscovery={() => {}}
      currentApp="claude"
    />,
  );

  expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
  expect(screen.getByText("2")).toBeInTheDocument();
  expect(screen.queryByText("Skill Alpha")).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "skills.library.expand" }));

  expect(screen.getByText("Skill Alpha")).toBeInTheDocument();
  expect(screen.getByText("Skill Beta")).toBeInTheDocument();
});

it("toggles every child skill when a repository agent toggle is clicked", async () => {
  installedSkillsMock = [
    makeInstalledSkill({ id: "skill-alpha", directory: "alpha" }),
    makeInstalledSkill({
      id: "skill-beta",
      name: "Skill Beta",
      directory: "beta",
      apps: {
        claude: false,
        codex: false,
        gemini: false,
        opencode: false,
        openclaw: false,
        hermes: false,
      },
    }),
  ];

  render(
    <UnifiedSkillsPanel
      onOpenDiscovery={() => {}}
      currentApp="claude"
    />,
  );

  const libraryRow = screen.getByText("owner-a/repo-a").closest("div");
  expect(libraryRow).not.toBeNull();

  await userEvent.click(screen.getByRole("button", { name: "Claude" }));

  await waitFor(() => {
    expect(toggleSkillAppMock).toHaveBeenCalledWith({
      id: "skill-beta",
      app: "claude",
      enabled: true,
    });
  });
  expect(toggleSkillAppMock).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run installed panel tests and verify RED**

Run:

```powershell
pnpm test:unit -- tests/components/UnifiedSkillsPanel.test.tsx
```

Expected: FAIL because the installed page still renders flat child skill rows and no `skills.library.expand` button exists.

- [ ] **Step 3: Implement installed groups**

In `src/components/skills/UnifiedSkillsPanel.tsx`:

1. Add imports:

```ts
import { SkillLibraryGroupRow } from "@/components/skills/SkillLibraryGroupRow";
import {
  createSkillLibraryGroups,
  type SkillLibraryGroup,
} from "@/components/skills/skillLibraryGroups";
```

2. Add expanded state inside `UnifiedSkillsPanel`:

```ts
const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
```

3. Add grouped installed data after `enabledCounts`:

```ts
const installedGroups = useMemo(
  () =>
    createSkillLibraryGroups(skills || [], {
      source: "repository",
      getInstalled: () => true,
      getApps: (skill) => skill.apps,
      appIds: SKILLS_APP_IDS,
      hasUpdate: (skill) => Boolean(updatesMap[skill.id]),
    }),
  [skills, updatesMap],
);
```

4. Add a library toggle handler:

```ts
const handleToggleLibraryApp = async (
  group: SkillLibraryGroup<InstalledSkill>,
  app: AppId,
  enabled: boolean,
) => {
  try {
    for (const skill of group.skills) {
      if (Boolean(skill.apps[app]) !== enabled) {
        await toggleAppMutation.mutateAsync({
          id: skill.id,
          app,
          enabled,
        });
      }
    }
  } catch (error) {
    toast.error(t("common.error"), { description: String(error) });
  }
};
```

5. Replace the flat `skills.map(...)` list with grouped rendering:

```tsx
{installedGroups.map((group, index) => {
  const expanded = Boolean(expandedGroups[group.id]);
  const subtitle =
    group.source === "local"
      ? t("skills.library.local")
      : `${t("skills.repo.branch")}: ${group.repoBranch}`;

  return (
    <SkillLibraryGroupRow
      key={group.id}
      title={group.name}
      subtitle={subtitle}
      countLabel={String(group.skillCount)}
      statusLabel={group.hasUpdate ? t("skills.updateAvailable") : undefined}
      statusClassName={
        group.hasUpdate
          ? "border-amber-500 text-amber-600 dark:text-amber-400"
          : undefined
      }
      expanded={expanded}
      expandLabel={t("skills.library.expand")}
      collapseLabel={t("skills.library.collapse")}
      onExpandedChange={(nextExpanded) =>
        setExpandedGroups((current) => ({
          ...current,
          [group.id]: nextExpanded,
        }))
      }
      actions={
        <AppToggleGroup
          apps={group.appStates || {}}
          onToggle={(app, enabled) =>
            handleToggleLibraryApp(group, app, enabled)
          }
          appIds={SKILLS_APP_IDS}
        />
      }
      isLast={index === installedGroups.length - 1}
    >
      {group.skills.map((skill, skillIndex) => (
        <InstalledSkillListItem
          key={skill.id}
          skill={skill}
          hasUpdate={!!updatesMap[skill.id]}
          isUpdating={
            updateSkillMutation.isPending &&
            updateSkillMutation.variables === skill.id
          }
          onToggleApp={handleToggleApp}
          onUninstall={() => handleUninstall(skill)}
          onUpdate={() => handleUpdateSkill(skill)}
          isLast={skillIndex === group.skills.length - 1}
        />
      ))}
    </SkillLibraryGroupRow>
  );
})}
```

- [ ] **Step 4: Add locale keys needed by the test**

Add these keys under `skills` in all four locale files:

```json
"library": {
  "expand": "Expand skill library",
  "collapse": "Collapse skill library",
  "local": "Local skills",
  "installAll": "Install all",
  "installedAll": "Installed",
  "installedPartial": "Partially installed",
  "installedNone": "Not installed"
}
```

Use localized values for `zh.json`, `zh-TW.json`, and `ja.json`.

- [ ] **Step 5: Run installed panel tests and verify GREEN**

Run:

```powershell
pnpm test:unit -- tests/components/UnifiedSkillsPanel.test.tsx
```

Expected: PASS.

- [ ] **Step 6: Commit Task 4**

Run:

```powershell
git add -- src/components/skills/UnifiedSkillsPanel.tsx tests/components/UnifiedSkillsPanel.test.tsx src/i18n/locales/en.json src/i18n/locales/zh.json src/i18n/locales/zh-TW.json src/i18n/locales/ja.json
git commit -m "feat(skills): group installed skills by library"
```

---

### Task 5: Group Configured Repository Discovery

**Files:**
- Modify: `src/components/skills/SkillsPage.tsx`
- Modify: `tests/components/SkillsPageInstall.test.tsx`

**Interfaces:**
- Configured repository source renders groups from `filteredSkills`.
- Group child install calls existing `useInstallSkill()` with the exact selected child skill.
- Group bulk install calls child install for each uninstalled child.

- [ ] **Step 1: Write RED tests for configured repository grouping**

Add to `tests/components/SkillsPageInstall.test.tsx`:

```ts
it("groups configured repository skills and installs the selected child", async () => {
  discoverableSkillsMock = [
    makeDiscoverableSkill({
      key: "alpha:owner-a:repo-a",
      name: "Alpha Skill",
      directory: "alpha",
      repoOwner: "owner-a",
      repoName: "repo-a",
    }),
    makeDiscoverableSkill({
      key: "beta:owner-a:repo-a",
      name: "Beta Skill",
      directory: "beta",
      repoOwner: "owner-a",
      repoName: "repo-a",
    }),
  ];
  skillReposMock = [makeSkillRepo()];

  render(<SkillsPage initialApp="claude" />);
  const user = userEvent.setup();

  expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
  expect(screen.queryByText("Alpha Skill")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "skills.library.expand" }));
  await user.click(screen.getByRole("button", { name: /Beta Skill.*skills.install/s }));

  await waitFor(() => {
    expect(installMutateAsyncMock).toHaveBeenCalledTimes(1);
  });
  expect(installMutateAsyncMock.mock.calls[0][0].skill.name).toBe("Beta Skill");
});
```

- [ ] **Step 2: Run SkillsPage tests and verify RED**

Run:

```powershell
pnpm test:unit -- tests/components/SkillsPageInstall.test.tsx
```

Expected: FAIL because configured repository discovery still renders flat cards.

- [ ] **Step 3: Implement configured repository groups**

In `src/components/skills/SkillsPage.tsx`:

1. Remove the `SkillCard` import after it is no longer used.

2. Add imports:

```ts
import { ExternalLink } from "lucide-react";
import { settingsApi } from "@/lib/api";
import { SkillLibraryGroupRow } from "./SkillLibraryGroupRow";
import {
  createSkillLibraryGroups,
  toDiscoverableSkillFromSkillsSh,
  type SkillLibraryGroup,
} from "./skillLibraryGroups";
```

3. Replace the local `toDiscoverableSkill` helper with the imported `toDiscoverableSkillFromSkillsSh`.

4. Add grouped data:

```ts
const filteredSkillGroups = useMemo(
  () =>
    createSkillLibraryGroups(filteredSkills, {
      source: "repository",
      getInstalled: (skill) => skill.installed,
    }),
  [filteredSkills],
);
```

5. Add discovery install helpers:

```ts
const installSkill = async (skill: DiscoverableSkill): Promise<boolean> => {
  try {
    await installMutation.mutateAsync({
      skill,
      currentApp,
    });
    toast.success(t("skills.installSuccess", { name: skill.name }), {
      closeButton: true,
    });
    return true;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const { title, description } = formatSkillError(
      errorMessage,
      t,
      "skills.installFailed",
    );
    toast.error(title, {
      description,
      duration: 10000,
    });
    console.error("Install skill failed:", error);
    return false;
  }
};

const handleInstallGroup = async <TSkill extends DiscoverableSkillItem>(
  group: SkillLibraryGroup<TSkill>,
) => {
  let installedCount = 0;
  for (const skill of group.skills) {
    if (!skill.installed) {
      const installed = await installSkill(skill);
      if (installed) {
        installedCount += 1;
      }
    }
  }
  if (installedCount > 1) {
    toast.success(t("skills.library.installSuccess", { count: installedCount }), {
      closeButton: true,
    });
  }
};
```

6. Replace `handleInstall` body with lookup plus `await installSkill(skill)`.

7. Add a child item component in `SkillsPage.tsx`:

```tsx
const getDiscoverySkillActionLabel = (
  skillName: string,
  actionLabel: string,
) => `${skillName} ${actionLabel}`;

interface DiscoverySkillListItemProps {
  skill: DiscoverableSkillItem;
  installs?: number;
  onInstall: (key: string) => Promise<void>;
  onUninstall: (directory: string) => Promise<void>;
}

const DiscoverySkillListItem: React.FC<DiscoverySkillListItemProps> = ({
  skill,
  installs,
  onInstall,
  onUninstall,
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);

  const handleInstallClick = async () => {
    setLoading(true);
    try {
      await onInstall(skill.key);
    } finally {
      setLoading(false);
    }
  };

  const handleUninstallClick = async () => {
    await onUninstall(skill.directory);
  };

  const handleOpenGithub = async () => {
    if (!skill.readmeUrl) return;
    try {
      await settingsApi.openExternal(skill.readmeUrl);
    } catch (error) {
      console.error("Failed to open URL:", error);
    }
  };

  return (
    <div className="flex items-center gap-3 px-4 py-2.5 border-b border-border-default last:border-b-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm text-foreground truncate">
            {skill.name}
          </span>
          {typeof installs === "number" && (
            <span className="text-[11px] text-muted-foreground">
              {t("skills.skillssh.installs", { count: installs })}
            </span>
          )}
        </div>
        {skill.description && (
          <p className="text-xs text-muted-foreground truncate" title={skill.description}>
            {skill.description}
          </p>
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        {skill.readmeUrl && (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={handleOpenGithub}
            aria-label={getDiscoverySkillActionLabel(skill.name, t("skills.view"))}
            title={t("skills.view")}
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
        )}
        {skill.installed ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleUninstallClick}
            aria-label={getDiscoverySkillActionLabel(skill.name, t("skills.installed"))}
          >
            {t("skills.installed")}
          </Button>
        ) : (
          <Button
            variant="mcp"
            size="sm"
            onClick={handleInstallClick}
            disabled={loading}
            aria-label={getDiscoverySkillActionLabel(skill.name, t("skills.install"))}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {loading ? t("skills.installing") : t("skills.install")}
          </Button>
        )}
      </div>
    </div>
  );
};
```

8. Replace the configured repository flat grid with group rows:

```tsx
<div className="rounded-xl border border-border-default overflow-hidden">
  {filteredSkillGroups.map((group, index) => {
    const expanded = Boolean(expandedGroups[group.id]);
    const statusLabel =
      group.installedState === "all"
        ? t("skills.library.installedAll")
        : group.installedState === "partial"
          ? t("skills.library.installedPartial")
          : t("skills.library.installedNone");

    return (
      <SkillLibraryGroupRow
        key={group.id}
        title={group.name}
        subtitle={`${t("skills.repo.branch")}: ${group.repoBranch}`}
        countLabel={String(group.skillCount)}
        statusLabel={statusLabel}
        expanded={expanded}
        expandLabel={t("skills.library.expand")}
        collapseLabel={t("skills.library.collapse")}
        onExpandedChange={(nextExpanded) =>
          setExpandedGroups((current) => ({
            ...current,
            [group.id]: nextExpanded,
          }))
        }
        actions={
          group.installedState !== "all" ? (
            <Button
              type="button"
              variant="mcp"
              size="sm"
              onClick={() => handleInstallGroup(group)}
            >
              {t("skills.library.installAll")}
            </Button>
          ) : null
        }
        isLast={index === filteredSkillGroups.length - 1}
      >
        {group.skills.map((skill) => (
          <DiscoverySkillListItem
            key={skill.key}
            skill={skill}
            onInstall={handleInstall}
            onUninstall={handleUninstall}
          />
        ))}
      </SkillLibraryGroupRow>
    );
  })}
</div>
```

- [ ] **Step 4: Run SkillsPage tests and verify GREEN**

Run:

```powershell
pnpm test:unit -- tests/components/SkillsPageInstall.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 5**

Run:

```powershell
git add -- src/components/skills/SkillsPage.tsx tests/components/SkillsPageInstall.test.tsx
git commit -m "feat(skills): group repository discovery by library"
```

---

### Task 6: Group `skills.sh` Search Results

**Files:**
- Modify: `src/components/skills/SkillsPage.tsx`
- Modify: `tests/components/SkillsPageInstall.test.tsx`

**Interfaces:**
- `skills.sh` accumulated results are normalized to discoverable skill shape plus `installs`.
- Same repository results merge into one visible library group.
- Existing regression for shared directory across different repositories remains covered.

- [ ] **Step 1: Write RED tests for `skills.sh` grouping**

Add to `tests/components/SkillsPageInstall.test.tsx`:

```ts
it("groups skills.sh results by repository", async () => {
  setSearchResult("agent", 0, {
    skills: [
      makeSkillsShSkill({
        key: "alpha:owner-a:repo-a",
        name: "Alpha Skill",
        directory: "alpha",
      }),
      makeSkillsShSkill({
        key: "beta:owner-a:repo-a",
        name: "Beta Skill",
        directory: "beta",
      }),
    ],
    totalCount: 2,
    query: "agent",
  });

  render(<SkillsPage initialApp="claude" />);
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: /skills\.sh/i }));
  await user.type(
    screen.getByPlaceholderText("skills.skillssh.searchPlaceholder"),
    "agent",
  );
  await user.click(screen.getByRole("button", { name: "skills.search" }));

  await waitFor(() => {
    expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
  });
  expect(screen.queryByText("Alpha Skill")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "skills.library.expand" }));
  expect(screen.getByText("Alpha Skill")).toBeInTheDocument();
  expect(screen.getByText("Beta Skill")).toBeInTheDocument();
});
```

Replace the click portion of the existing "installs the second skill when two results share the same directory" test with:

```ts
await waitFor(() => {
  expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
  expect(screen.getByText("owner-b/repo-b")).toBeInTheDocument();
});

await user.click(screen.getAllByRole("button", { name: "skills.library.expand" })[1]);
await user.click(screen.getByRole("button", { name: /Agent Browser B.*skills.install/s }));

await waitFor(() => {
  expect(installMutateAsyncMock).toHaveBeenCalledTimes(1);
});
const callArgs = installMutateAsyncMock.mock.calls[0][0];
expect(callArgs.skill.repoOwner).toBe("owner-b");
expect(callArgs.skill.repoName).toBe("repo-b");
expect(callArgs.skill.name).toBe("Agent Browser B");
```

- [ ] **Step 2: Run SkillsPage tests and verify RED**

Run:

```powershell
pnpm test:unit -- tests/components/SkillsPageInstall.test.tsx
```

Expected: FAIL because `skills.sh` still renders flat cards.

- [ ] **Step 3: Implement `skills.sh` groups**

In `src/components/skills/SkillsPage.tsx` add:

```ts
type SkillsShDiscoveryItem = DiscoverableSkillItem & { installs?: number };

const skillsShItems: SkillsShDiscoveryItem[] = useMemo(
  () =>
    accumulatedResults.map((skill) => ({
      ...toDiscoverableSkillFromSkillsSh(skill),
      installed: isSkillsShInstalled(skill),
      installs: skill.installs,
    })),
  [accumulatedResults, installedKeys],
);

const skillsShGroups = useMemo(
  () =>
    createSkillLibraryGroups(skillsShItems, {
      source: "skillssh",
      getInstalled: (skill) => skill.installed,
    }),
  [skillsShItems],
);
```

Replace the `skills.sh` flat grid with:

```tsx
<div className="rounded-xl border border-border-default overflow-hidden">
  {skillsShGroups.map((group, index) => {
    const expanded = Boolean(expandedGroups[group.id]);
    const statusLabel =
      group.installedState === "all"
        ? t("skills.library.installedAll")
        : group.installedState === "partial"
          ? t("skills.library.installedPartial")
          : t("skills.library.installedNone");

    return (
      <SkillLibraryGroupRow
        key={group.id}
        title={group.name}
        subtitle={`${t("skills.repo.branch")}: ${group.repoBranch}`}
        countLabel={String(group.skillCount)}
        statusLabel={statusLabel}
        expanded={expanded}
        expandLabel={t("skills.library.expand")}
        collapseLabel={t("skills.library.collapse")}
        onExpandedChange={(nextExpanded) =>
          setExpandedGroups((current) => ({
            ...current,
            [group.id]: nextExpanded,
          }))
        }
        actions={
          group.installedState !== "all" ? (
            <Button
              type="button"
              variant="mcp"
              size="sm"
              onClick={() => handleInstallGroup(group)}
            >
              {t("skills.library.installAll")}
            </Button>
          ) : null
        }
        isLast={index === skillsShGroups.length - 1}
      >
        {group.skills.map((skill) => (
          <DiscoverySkillListItem
            key={skill.key}
            skill={skill}
            installs={skill.installs}
            onInstall={handleInstall}
            onUninstall={handleUninstall}
          />
        ))}
      </SkillLibraryGroupRow>
    );
  })}
</div>
```

Keep the existing load-more button and powered-by footer after this grouped list.

- [ ] **Step 4: Run SkillsPage tests and verify GREEN**

Run:

```powershell
pnpm test:unit -- tests/components/SkillsPageInstall.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit Task 6**

Run:

```powershell
git add -- src/components/skills/SkillsPage.tsx tests/components/SkillsPageInstall.test.tsx
git commit -m "feat(skills): group skillssh results by library"
```

---

### Task 7: Repository Manager Counts and Locale Completion

**Files:**
- Modify: `src/components/skills/RepoManagerPanel.tsx`
- Modify: `src/i18n/locales/en.json`
- Modify: `src/i18n/locales/zh.json`
- Modify: `src/i18n/locales/zh-TW.json`
- Modify: `src/i18n/locales/ja.json`

**Interfaces:**
- Repository manager keeps existing add/remove behavior.
- Skill counts remain branch-aware.
- Locale keys added in Task 4 are present in every supported locale.

- [ ] **Step 1: Update repository count helper**

In `src/components/skills/RepoManagerPanel.tsx`, import the library helper:

```ts
import { createSkillLibraryGroups } from "@/components/skills/skillLibraryGroups";
```

Replace `getSkillCount` with:

```ts
const skillGroups = createSkillLibraryGroups(skills, {
  source: "repository",
});

const getSkillCount = (repo: SkillRepo) => {
  const repoId = `repo:${repo.owner.toLowerCase()}/${repo.name.toLowerCase()}#${(repo.branch || "main").toLowerCase()}`;
  return skillGroups.find((group) => group.id === repoId)?.skillCount ?? 0;
};
```

- [ ] **Step 2: Ensure locale values are complete**

Use these English values in `src/i18n/locales/en.json` under `skills.library`:

```json
{
  "expand": "Expand skill library",
  "collapse": "Collapse skill library",
  "local": "Local skills",
  "installAll": "Install all",
  "installSuccess": "Installed {{count}} skills",
  "installedAll": "Installed",
  "installedPartial": "Partially installed",
  "installedNone": "Not installed"
}
```

Use equivalent localized values:

- `zh.json`: `展开技能库`, `收起技能库`, `本地技能`, `全部安装`, `已安装 {{count}} 个技能`, `已安装`, `部分安装`, `未安装`
- `zh-TW.json`: `展開技能庫`, `收起技能庫`, `本機技能`, `全部安裝`, `已安裝 {{count}} 個技能`, `已安裝`, `部分安裝`, `未安裝`
- `ja.json`: `スキルライブラリを展開`, `スキルライブラリを折りたたむ`, `ローカルスキル`, `すべてインストール`, `{{count}} 件のスキルをインストールしました`, `インストール済み`, `一部インストール済み`, `未インストール`

- [ ] **Step 3: Run targeted tests**

Run:

```powershell
pnpm test:unit -- tests/components/skillLibraryGroups.test.ts tests/components/UnifiedSkillsPanel.test.tsx tests/components/SkillsPageInstall.test.tsx
```

Expected: PASS.

- [ ] **Step 4: Commit Task 7**

Run:

```powershell
git add -- src/components/skills/RepoManagerPanel.tsx src/i18n/locales/en.json src/i18n/locales/zh.json src/i18n/locales/zh-TW.json src/i18n/locales/ja.json
git commit -m "chore(skills): align library labels and counts"
```

---

### Task 8: Final Verification

**Files:**
- All modified files from Tasks 1 through 7.

**Interfaces:**
- No new production behavior beyond the approved grouped skill-library UI.
- `docs/FORK_DELTA.md` remains unchanged and is explicitly reported as not required.

- [ ] **Step 1: Run whitespace check**

Run:

```powershell
git diff --check
```

Expected: no output.

- [ ] **Step 2: Run targeted tests**

Run:

```powershell
pnpm test:unit -- tests/components/skillLibraryGroups.test.ts tests/components/UnifiedSkillsPanel.test.tsx tests/components/SkillsPageInstall.test.tsx
```

Expected: PASS.

- [ ] **Step 3: Run TypeScript check**

Run:

```powershell
pnpm typecheck
```

Expected: PASS.

- [ ] **Step 4: Run full unit suite when targeted checks pass**

Run:

```powershell
pnpm test:unit
```

Expected: PASS, or report any baseline/unrelated failure with exact failing suite names.

- [ ] **Step 5: Inspect final diff**

Run:

```powershell
git status --short
git diff --stat
git diff -- docs/FORK_DELTA.md
```

Expected:

- Only planned files are modified.
- `docs/FORK_DELTA.md` has no diff.

- [ ] **Step 6: Stop on unexpected remaining changes**

If `git status --short` is not clean after the task commits and verification, inspect the listed files and report them before creating another commit. Do not stage broad cleanup with `git add -A`.
