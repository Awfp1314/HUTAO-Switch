import { createRef } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";

import {
  SkillsPage,
  getSkillsPageHeaderActions,
  type SkillsPageHandle,
} from "@/components/skills/SkillsPage";
import type {
  DiscoverableSkill,
  InstalledSkill,
  SkillRepo,
  SkillsShDiscoverableSkill,
  SkillsShSearchResult,
} from "@/lib/api/skills";

const installMutateAsyncMock = vi.fn();
let discoverableSkillsMock: DiscoverableSkill[] = [];
let installedSkillsMock: InstalledSkill[] = [];
let skillReposMock: SkillRepo[] = [];
const refetchDiscoverableMock = vi.fn();

// Stable cache so repeated renders see referentially-equal data.
// SkillsPage has `useEffect([skillsShResult, ...])` that calls setState — a
// fresh object every render would loop forever.
const searchCache = new Map<
  string,
  {
    data: SkillsShSearchResult | undefined;
    isLoading: boolean;
    isFetching: boolean;
    isPlaceholderData?: boolean;
  }
>();

const setSearchResult = (
  query: string,
  offset: number,
  result: SkillsShSearchResult | undefined,
  state: Partial<{
    isLoading: boolean;
    isFetching: boolean;
    isPlaceholderData: boolean;
  }> = {},
) => {
  searchCache.set(`${query}:${offset}`, {
    data: result,
    isLoading: false,
    isFetching: false,
    ...state,
  });
};

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/hooks/useSkills", () => ({
  useDiscoverableSkills: () => ({
    data: discoverableSkillsMock,
    isLoading: false,
    isFetching: false,
    refetch: refetchDiscoverableMock,
  }),
  useInstalledSkills: () => ({
    data: installedSkillsMock,
    isLoading: false,
  }),
  useInstallSkill: () => ({
    mutateAsync: installMutateAsyncMock,
  }),
  useSkillRepos: () => ({
    data: skillReposMock,
    refetch: vi.fn(),
  }),
  useAddSkillRepo: () => ({
    mutateAsync: vi.fn(),
  }),
  useRemoveSkillRepo: () => ({
    mutateAsync: vi.fn(),
  }),
  useSearchSkillsSh: (query: string, _limit: number, offset: number) => {
    const cached = searchCache.get(`${query}:${offset}`);
    if (cached) return cached;
    return { data: undefined, isLoading: false, isFetching: false };
  },
}));

const makeSkillsShSkill = (
  overrides: Partial<SkillsShDiscoverableSkill> = {},
): SkillsShDiscoverableSkill => ({
  key: "agent-browser:owner-a:repo-a",
  name: "Agent Browser",
  directory: "agent-browser",
  repoOwner: "owner-a",
  repoName: "repo-a",
  repoBranch: "main",
  installs: 100,
  readmeUrl: "https://example.com/a",
  ...overrides,
});

const makeDiscoverableSkill = (
  overrides: Partial<DiscoverableSkill> = {},
): DiscoverableSkill => ({
  key: "repo-skill:owner-a:repo-a",
  name: "Repo Skill",
  description: "Skill from a configured repository",
  directory: "repo-skill",
  readmeUrl: "https://example.com/repo-skill",
  repoOwner: "owner-a",
  repoName: "repo-a",
  repoBranch: "main",
  ...overrides,
});

const makeSkillRepo = (overrides: Partial<SkillRepo> = {}): SkillRepo => ({
  owner: "owner-a",
  name: "repo-a",
  branch: "main",
  enabled: true,
  ...overrides,
});

const makeInstalledSkill = (
  overrides: Partial<InstalledSkill> = {},
): InstalledSkill => ({
  id: "installed-alpha",
  name: "Installed Skill",
  description: "Installed skill",
  directory: "installed-skill",
  repoOwner: "owner-a",
  repoName: "repo-a",
  repoBranch: "main",
  readmeUrl: "https://example.com/installed-skill",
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

describe("SkillsPage - skills.sh install (regression)", () => {
  beforeEach(() => {
    installMutateAsyncMock.mockReset();
    installMutateAsyncMock.mockResolvedValue({});
    discoverableSkillsMock = [];
    installedSkillsMock = [];
    skillReposMock = [];
    refetchDiscoverableMock.mockReset();
    searchCache.clear();
  });

  it("installs the second skill when two results share the same directory", async () => {
    const first = makeSkillsShSkill({
      key: "agent-browser:owner-a:repo-a",
      name: "Agent Browser A",
      repoOwner: "owner-a",
      repoName: "repo-a",
    });
    const second = makeSkillsShSkill({
      key: "agent-browser:owner-b:repo-b",
      name: "Agent Browser B",
      repoOwner: "owner-b",
      repoName: "repo-b",
    });

    setSearchResult("agent", 0, {
      skills: [first, second],
      totalCount: 2,
      query: "agent",
    });

    const ref = createRef<SkillsPageHandle>();
    render(<SkillsPage ref={ref} initialApp="claude" />);

    const user = userEvent.setup();

    // Switch to skills.sh source
    await user.click(screen.getByRole("button", { name: /skills\.sh/i }));

    // Type a query and submit
    const input = screen.getByPlaceholderText(
      "skills.skillssh.searchPlaceholder",
    );
    await user.type(input, "agent");
    await user.click(screen.getByRole("button", { name: "skills.search" }));

    await waitFor(() => {
      expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
      expect(screen.getByText("owner-b/repo-b")).toBeInTheDocument();
    });

    await user.click(
      screen.getAllByRole("button", { name: "skills.library.expand" })[1],
    );
    await user.click(
      screen.getByRole("button", {
        name: /Agent Browser B.*skills.install/s,
      }),
    );

    await waitFor(() => {
      expect(installMutateAsyncMock).toHaveBeenCalledTimes(1);
    });
    const callArgs = installMutateAsyncMock.mock.calls[0][0];
    expect(callArgs.skill.repoOwner).toBe("owner-b");
    expect(callArgs.skill.repoName).toBe("repo-b");
    expect(callArgs.skill.name).toBe("Agent Browser B");
  });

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

    await user.click(
      screen.getByRole("button", { name: "skills.library.expand" }),
    );
    expect(screen.getByText("Alpha Skill")).toBeInTheDocument();
    expect(screen.getByText("Beta Skill")).toBeInTheDocument();
  });

  it("keeps skills.sh results when submitting the same query again", async () => {
    const figmaSkill = makeSkillsShSkill({
      key: "figma-use:figma:mcp-server-guide",
      name: "figma-use",
      directory: "figma-use",
      repoOwner: "figma",
      repoName: "mcp-server-guide",
    });

    setSearchResult("figma", 0, {
      skills: [figmaSkill],
      totalCount: 1,
      query: "figma",
    });

    render(<SkillsPage initialApp="claude" />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: /skills\.sh/i }));
    const input = screen.getByPlaceholderText(
      "skills.skillssh.searchPlaceholder",
    );
    await user.type(input, "figma");

    const searchButton = screen.getByRole("button", {
      name: "skills.search",
    });
    await user.click(searchButton);

    await waitFor(() => {
      expect(screen.getByText("figma/mcp-server-guide")).toBeInTheDocument();
    });

    await user.click(searchButton);

    expect(screen.getByText("figma/mcp-server-guide")).toBeInTheDocument();
  });

  it("shows the skills.sh loading state while a new query is fetching", async () => {
    const figmaSkill = makeSkillsShSkill({
      key: "figma-use:figma:mcp-server-guide",
      name: "figma-use",
      directory: "figma-use",
      repoOwner: "figma",
      repoName: "mcp-server-guide",
    });

    setSearchResult("figma", 0, {
      skills: [figmaSkill],
      totalCount: 1,
      query: "figma",
    });
    setSearchResult("react", 0, undefined, { isFetching: true });

    render(<SkillsPage initialApp="claude" />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: /skills\.sh/i }));
    const input = screen.getByPlaceholderText(
      "skills.skillssh.searchPlaceholder",
    );
    await user.type(input, "figma");

    const searchButton = screen.getByRole("button", {
      name: "skills.search",
    });
    await user.click(searchButton);

    await waitFor(() => {
      expect(screen.getByText("figma/mcp-server-guide")).toBeInTheDocument();
    });

    await user.clear(input);
    await user.type(input, "react");
    await user.click(searchButton);

    expect(screen.getByText("skills.skillssh.loading")).toBeInTheDocument();
  });

  it("reports the effective skills.sh source to parent chrome", async () => {
    const onSourceChange = vi.fn();

    render(<SkillsPage initialApp="claude" onSourceChange={onSourceChange} />);

    await waitFor(() => {
      expect(onSourceChange).toHaveBeenCalledWith("skillssh");
    });
  });

  it("installs skills.sh search results from the automatic skills.sh view when no repos are configured", async () => {
    const skill = makeSkillsShSkill({
      key: "alpha:owner-a:repo-a",
      name: "Alpha Skill",
      directory: "alpha",
      repoOwner: "owner-a",
      repoName: "repo-a",
      repoBranch: "main",
    });
    setSearchResult("agent", 0, {
      skills: [skill],
      totalCount: 1,
      query: "agent",
    });

    render(<SkillsPage initialApp="claude" />);
    const user = userEvent.setup();

    const input = screen.getByPlaceholderText(
      "skills.skillssh.searchPlaceholder",
    );
    await user.type(input, "agent");
    await user.click(screen.getByRole("button", { name: "skills.search" }));

    await waitFor(() => {
      expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: "skills.library.expand" }),
    );
    await user.click(
      screen.getByRole("button", {
        name: /Alpha Skill.*skills.install/s,
      }),
    );

    await waitFor(() => {
      expect(installMutateAsyncMock).toHaveBeenCalledTimes(1);
    });
    expect(installMutateAsyncMock.mock.calls[0][0].skill).toMatchObject({
      name: "Alpha Skill",
      directory: "alpha",
      repoOwner: "owner-a",
      repoName: "repo-a",
      repoBranch: "main",
    });
  });

  it("keeps the repository source when configured repositories return no discoverable skills", async () => {
    skillReposMock = [makeSkillRepo()];
    const onSourceChange = vi.fn();

    render(<SkillsPage initialApp="claude" onSourceChange={onSourceChange} />);

    await waitFor(() => {
      expect(onSourceChange).toHaveBeenCalledWith("repos");
    });
    expect(
      screen.getByPlaceholderText("skills.searchPlaceholder"),
    ).toBeVisible();
  });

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

    expect(screen.getAllByText("owner-a/repo-a").length).toBeGreaterThan(0);
    expect(screen.queryByText("Alpha Skill")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "skills.library.expand" }),
    );
    await user.click(
      screen.getByRole("button", {
        name: /Beta Skill.*skills.install/s,
      }),
    );

    await waitFor(() => {
      expect(installMutateAsyncMock).toHaveBeenCalledTimes(1);
    });
    expect(installMutateAsyncMock.mock.calls[0][0].skill.name).toBe(
      "Beta Skill",
    );
  });

  it("installs the selected branch-specific repository child from the expanded group", async () => {
    discoverableSkillsMock = [
      makeDiscoverableSkill({
        key: "alpha:owner-a:repo-a",
        name: "Alpha Skill Main",
        directory: "alpha",
        repoOwner: "owner-a",
        repoName: "repo-a",
        repoBranch: "main",
      }),
      makeDiscoverableSkill({
        key: "alpha:owner-a:repo-a",
        name: "Alpha Skill Dev",
        directory: "alpha",
        repoOwner: "owner-a",
        repoName: "repo-a",
        repoBranch: "dev",
      }),
    ];
    skillReposMock = [
      makeSkillRepo(),
      makeSkillRepo({ branch: "dev" }),
    ];

    render(<SkillsPage initialApp="claude" />);
    const user = userEvent.setup();

    expect(screen.getAllByText("owner-a/repo-a").length).toBeGreaterThan(0);

    await user.click(
      screen.getAllByRole("button", { name: "skills.library.expand" })[1],
    );
    await user.click(
      screen.getByRole("button", {
        name: /Alpha Skill Dev.*skills.install/s,
      }),
    );

    await waitFor(() => {
      expect(installMutateAsyncMock).toHaveBeenCalledTimes(1);
    });
    expect(installMutateAsyncMock.mock.calls[0][0].skill).toMatchObject({
      name: "Alpha Skill Dev",
      directory: "alpha",
      repoOwner: "owner-a",
      repoName: "repo-a",
      repoBranch: "dev",
    });
  });

  it("bulk install only installs uninstalled repository children", async () => {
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
      makeDiscoverableSkill({
        key: "gamma:owner-a:repo-a",
        name: "Gamma Skill",
        directory: "gamma",
        repoOwner: "owner-a",
        repoName: "repo-a",
      }),
    ];
    installedSkillsMock = [
      makeInstalledSkill({
        id: "installed-beta",
        name: "Beta Skill",
        directory: "beta",
        repoOwner: "owner-a",
        repoName: "repo-a",
      }),
    ];
    skillReposMock = [makeSkillRepo()];

    render(<SkillsPage initialApp="claude" />);
    const user = userEvent.setup();

    await user.click(
      screen.getByRole("button", { name: "skills.library.installAll" }),
    );

    await waitFor(() => {
      expect(installMutateAsyncMock).toHaveBeenCalledTimes(2);
    });

    expect(
      installMutateAsyncMock.mock.calls.map((call) => call[0].skill.name),
    ).toEqual(["Alpha Skill", "Gamma Skill"]);
  });

  it("can switch back to repository results after discoverable skills refresh", async () => {
    const onSourceChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <SkillsPage initialApp="claude" onSourceChange={onSourceChange} />,
    );

    await waitFor(() => {
      expect(onSourceChange).toHaveBeenCalledWith("skillssh");
    });

    await user.click(screen.getByRole("button", { name: /skills\.sh/i }));

    discoverableSkillsMock = [makeDiscoverableSkill()];
    skillReposMock = [makeSkillRepo()];
    rerender(
      <SkillsPage initialApp="claude" onSourceChange={onSourceChange} />,
    );

    await user.click(
      screen.getByRole("button", { name: "skills.searchSource.repos" }),
    );

    expect(screen.getAllByText("owner-a/repo-a").length).toBeGreaterThan(0);
    expect(screen.queryByText("Repo Skill")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "skills.library.expand" }),
    );

    expect(screen.getByText("Repo Skill")).toBeInTheDocument();
    expect(onSourceChange).toHaveBeenCalledWith("repos");
  });

  it("exposes repository-only header actions for the parent chrome", () => {
    expect(
      getSkillsPageHeaderActions("repos").map((action) => action.key),
    ).toEqual(["refresh-repos", "manage-repos"]);
    expect(
      getSkillsPageHeaderActions("skillssh").map((action) => action.key),
    ).toEqual(["manage-repos"]);
  });
});
