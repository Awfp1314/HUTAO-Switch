import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RepoManagerPanel } from "@/components/skills/RepoManagerPanel";
import type { DiscoverableSkill, SkillRepo } from "@/lib/api/skills";

const { openExternalMock } = vi.hoisted(() => ({
  openExternalMock: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number; defaultValue?: string }) => {
      if (key === "skills.repo.skillCount") {
        return `skills:${options?.count ?? 0}`;
      }

      return options?.defaultValue ?? key;
    },
  }),
}));

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return {
    ...actual,
    settingsApi: {
      ...actual.settingsApi,
      openExternal: openExternalMock,
    },
  };
});

const makeRepo = (overrides: Partial<SkillRepo> = {}): SkillRepo => ({
  owner: "owner-a",
  name: "repo-a",
  branch: "main",
  enabled: true,
  ...overrides,
});

const makeSkill = (
  overrides: Partial<DiscoverableSkill> = {},
): DiscoverableSkill => ({
  key: "alpha:owner-a:repo-a",
  name: "Alpha",
  description: "Alpha skill",
  directory: "alpha",
  repoOwner: "owner-a",
  repoName: "repo-a",
  repoBranch: "main",
  readmeUrl: "https://example.com/alpha",
  ...overrides,
});

const getRepoRow = (label: HTMLElement): HTMLElement | null =>
  label.closest("div.flex.items-center.justify-between") as HTMLElement | null;

describe("RepoManagerPanel", () => {
  beforeEach(() => {
    openExternalMock.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("renders branch-specific repository rows without duplicate React keys", () => {
    render(
      <RepoManagerPanel
        repos={[makeRepo({ branch: "main" }), makeRepo({ branch: "dev" })]}
        skills={[
          makeSkill({
            key: "alpha:owner-a:repo-a",
            name: "Alpha",
            directory: "alpha",
            repoBranch: "main",
          }),
          makeSkill({
            key: "beta:owner-a:repo-a",
            name: "Beta",
            directory: "beta",
            repoBranch: "dev",
          }),
          makeSkill({
            key: "gamma:owner-a:repo-a",
            name: "Gamma",
            directory: "gamma",
            repoBranch: "dev",
          }),
        ]}
        onAdd={vi.fn()}
        onRemove={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const repoRows = screen.getAllByText("owner-a/repo-a");
    expect(repoRows).toHaveLength(2);

    const mainRow = repoRows
      .map(getRepoRow)
      .find((row) => row && within(row).queryByText("skills.repo.branch: main"));
    expect(mainRow).not.toBeNull();
    expect(within(mainRow as HTMLElement).getByText("skills:1")).toBeInTheDocument();

    const devRow = repoRows
      .map(getRepoRow)
      .find((row) => row && within(row).queryByText("skills.repo.branch: dev"));
    expect(devRow).not.toBeNull();
    expect(within(devRow as HTMLElement).getByText("skills:2")).toBeInTheDocument();

    expect(console.error).not.toHaveBeenCalledWith(
      expect.stringContaining('Encountered two children with the same key'),
      expect.anything(),
    );
  });
});
