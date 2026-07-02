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
  nameTranslationKey?: string;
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

  return "";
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

function getAppEnabled(
  apps: Partial<Record<AppId, boolean>> | SkillApps | undefined,
  appId: AppId,
): boolean {
  return Boolean((apps as Partial<Record<AppId, boolean>> | undefined)?.[appId]);
}

export function createSkillLibraryGroups<TSkill extends SkillLibrarySkillLike>(
  skills: readonly TSkill[],
  options: CreateSkillLibraryGroupsOptions<TSkill>,
): SkillLibraryGroup<TSkill>[] {
  const groups = new Map<string, SkillLibraryGroup<TSkill>>();

  for (const skill of skills) {
    const id = getSkillLibraryId(skill);
    const existing = groups.get(id);
    const isLocal = id === LOCAL_GROUP_ID;

    const group =
      existing ??
      ({
        id,
        name: getSkillLibraryName(skill),
        nameTranslationKey: isLocal ? "skills.local" : undefined,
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
      ? group.skills.filter((skill) => options.getInstalled?.(skill)).length
      : 0;

    const appStates =
      options.getApps && options.appIds
        ? Object.fromEntries(
            options.appIds.map((appId) => {
              const enabledCount = group.skills.filter((skill) =>
                getAppEnabled(options.getApps?.(skill), appId),
              ).length;

              return [appId, getAppState(enabledCount, group.skills.length)];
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
