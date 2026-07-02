import { createRef } from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";

import UnifiedSkillsPanel, {
  type UnifiedSkillsPanelHandle,
} from "@/components/skills/UnifiedSkillsPanel";
import type { InstalledSkill } from "@/lib/api/skills";

const scanUnmanagedMock = vi.fn();
const toggleSkillAppMock = vi.fn();
const uninstallSkillMock = vi.fn();
const importSkillsMock = vi.fn();
const installFromZipMock = vi.fn();
const deleteSkillBackupMock = vi.fn();
const restoreSkillBackupMock = vi.fn();
let installedSkillsMock: InstalledSkill[] = [];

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

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/hooks/useSkills", () => ({
  useInstalledSkills: () => ({
    data: installedSkillsMock,
    isLoading: false,
  }),
  useSkillBackups: () => ({
    data: [],
    refetch: vi.fn(),
    isFetching: false,
  }),
  useDeleteSkillBackup: () => ({
    mutateAsync: deleteSkillBackupMock,
    isPending: false,
  }),
  useToggleSkillApp: () => ({
    mutateAsync: toggleSkillAppMock,
  }),
  useRestoreSkillBackup: () => ({
    mutateAsync: restoreSkillBackupMock,
    isPending: false,
  }),
  useUninstallSkill: () => ({
    mutateAsync: uninstallSkillMock,
  }),
  useScanUnmanagedSkills: () => ({
    data: [
      {
        directory: "shared-skill",
        name: "Shared Skill",
        description: "Imported from Claude",
        foundIn: ["claude"],
        path: "/tmp/shared-skill",
      },
    ],
    refetch: scanUnmanagedMock,
  }),
  useImportSkillsFromApps: () => ({
    mutateAsync: importSkillsMock,
  }),
  useInstallSkillsFromZip: () => ({
    mutateAsync: installFromZipMock,
  }),
  useCheckSkillUpdates: () => ({
    data: [],
    refetch: vi.fn(),
    isFetching: false,
  }),
  useUpdateSkill: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

describe("UnifiedSkillsPanel", () => {
  beforeEach(() => {
    installedSkillsMock = [];
    scanUnmanagedMock.mockResolvedValue({
      data: [
        {
          directory: "shared-skill",
          name: "Shared Skill",
          description: "Imported from Claude",
          foundIn: ["claude"],
          path: "/tmp/shared-skill",
        },
      ],
    });
    toggleSkillAppMock.mockReset();
    uninstallSkillMock.mockReset();
    importSkillsMock.mockReset();
    installFromZipMock.mockReset();
    deleteSkillBackupMock.mockReset();
    restoreSkillBackupMock.mockReset();
  });

  it("shows a repository row by default and reveals child skills when expanded", async () => {
    installedSkillsMock = [
      makeInstalledSkill({
        id: "skill-alpha",
        name: "Skill Alpha",
        directory: "alpha",
      }),
      makeInstalledSkill({
        id: "skill-beta",
        name: "Skill Beta",
        directory: "beta",
      }),
    ];

    render(
      <UnifiedSkillsPanel
        onOpenDiscovery={() => {}}
        currentApp="claude"
      />,
    );

    expect(screen.getAllByText("owner-a/repo-a").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2").length).toBeGreaterThan(0);
    expect(screen.queryByText("Skill Alpha")).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "skills.library.expand" }),
    );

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

    const mixedToggle = document.querySelector(
      'button[aria-pressed="mixed"]',
    ) as HTMLButtonElement | null;
    expect(mixedToggle).not.toBeNull();

    await userEvent.click(mixedToggle as HTMLButtonElement);

    await waitFor(() => {
      expect(toggleSkillAppMock).toHaveBeenCalledWith({
        id: "skill-beta",
        app: "claude",
        enabled: true,
      });
    });
    expect(toggleSkillAppMock).toHaveBeenCalledTimes(1);
  });

  it("continues toggling later child skills when the first repository toggle fails", async () => {
    installedSkillsMock = [
      makeInstalledSkill({
        id: "skill-alpha",
        directory: "alpha",
        apps: {
          claude: false,
          codex: false,
          gemini: false,
          opencode: false,
          openclaw: false,
          hermes: false,
        },
      }),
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
    toggleSkillAppMock
      .mockRejectedValueOnce(new Error("first failed"))
      .mockResolvedValueOnce(undefined);

    render(
      <UnifiedSkillsPanel
        onOpenDiscovery={() => {}}
        currentApp="claude"
      />,
    );

    const disabledToggle = screen.getByRole("button", { name: "Claude" });
    expect(disabledToggle).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(disabledToggle);

    await waitFor(() => {
      expect(toggleSkillAppMock).toHaveBeenCalledTimes(2);
    });
    expect(toggleSkillAppMock).toHaveBeenNthCalledWith(1, {
      id: "skill-alpha",
      app: "claude",
      enabled: true,
    });
    expect(toggleSkillAppMock).toHaveBeenNthCalledWith(2, {
      id: "skill-beta",
      app: "claude",
      enabled: true,
    });
  });

  it("shows an enabled repository app toggle and turns every child off", async () => {
    installedSkillsMock = [
      makeInstalledSkill({
        id: "skill-alpha",
        directory: "alpha",
        apps: {
          claude: true,
          codex: false,
          gemini: false,
          opencode: false,
          openclaw: false,
          hermes: false,
        },
      }),
      makeInstalledSkill({
        id: "skill-beta",
        name: "Skill Beta",
        directory: "beta",
        apps: {
          claude: true,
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

    const enabledToggle = screen.getByRole("button", { name: "Claude" });
    expect(enabledToggle).toHaveAttribute("aria-pressed", "true");
    expect(enabledToggle).toHaveAttribute("data-state", "on");

    await userEvent.click(enabledToggle);

    await waitFor(() => {
      expect(toggleSkillAppMock).toHaveBeenCalledTimes(2);
    });
    expect(toggleSkillAppMock).toHaveBeenNthCalledWith(1, {
      id: "skill-alpha",
      app: "claude",
      enabled: false,
    });
    expect(toggleSkillAppMock).toHaveBeenNthCalledWith(2, {
      id: "skill-beta",
      app: "claude",
      enabled: false,
    });
  });

  it("shows a disabled repository app toggle and turns every child on", async () => {
    installedSkillsMock = [
      makeInstalledSkill({
        id: "skill-alpha",
        directory: "alpha",
        apps: {
          claude: false,
          codex: false,
          gemini: false,
          opencode: false,
          openclaw: false,
          hermes: false,
        },
      }),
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

    const disabledToggle = screen.getByRole("button", { name: "Claude" });
    expect(disabledToggle).toHaveAttribute("aria-pressed", "false");
    expect(disabledToggle).toHaveAttribute("data-state", "off");

    await userEvent.click(disabledToggle);

    await waitFor(() => {
      expect(toggleSkillAppMock).toHaveBeenCalledTimes(2);
    });
    expect(toggleSkillAppMock).toHaveBeenNthCalledWith(1, {
      id: "skill-alpha",
      app: "claude",
      enabled: true,
    });
    expect(toggleSkillAppMock).toHaveBeenNthCalledWith(2, {
      id: "skill-beta",
      app: "claude",
      enabled: true,
    });
  });

  it("opens the import dialog without crashing when app toggles render", async () => {
    const ref = createRef<UnifiedSkillsPanelHandle>();

    render(
      <UnifiedSkillsPanel
        ref={ref}
        onOpenDiscovery={() => {}}
        currentApp="claude"
      />,
    );

    await act(async () => {
      await ref.current?.openImport();
    });

    await waitFor(() => {
      expect(screen.getByText("skills.import")).toBeInTheDocument();
      expect(screen.getByText("Shared Skill")).toBeInTheDocument();
      expect(screen.getByText("/tmp/shared-skill")).toBeInTheDocument();
    });
  });
});
