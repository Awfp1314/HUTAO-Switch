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
      name: "",
      nameTranslationKey: "skills.local",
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
