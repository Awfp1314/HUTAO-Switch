import {
  useState,
  useMemo,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RefreshCw,
  Search,
  Loader2,
  Settings,
  ExternalLink,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { RepoManagerPanel } from "./RepoManagerPanel";
import { SkillLibraryGroupRow } from "./SkillLibraryGroupRow";
import {
  createSkillLibraryGroups,
  toDiscoverableSkillFromSkillsSh,
  type SkillLibraryGroup,
} from "./skillLibraryGroups";
import {
  useDiscoverableSkills,
  useInstalledSkills,
  useInstallSkill,
  useSkillRepos,
  useAddSkillRepo,
  useRemoveSkillRepo,
  useSearchSkillsSh,
} from "@/hooks/useSkills";
import { settingsApi } from "@/lib/api";
import type { AppId } from "@/lib/api/types";
import type {
  DiscoverableSkill,
  SkillRepo,
  SkillsShDiscoverableSkill,
} from "@/lib/api/skills";
import { formatSkillError } from "@/lib/errors/skillErrorParser";

export type SkillsPageSource = "repos" | "skillssh";

interface SkillsPageProps {
  initialApp?: AppId;
  onSourceChange?: (source: SkillsPageSource) => void;
}

export interface SkillsPageHandle {
  refresh: () => void;
  openRepoManager: () => void;
}

type SkillsPageHeaderAction = {
  key: string;
  sources: readonly SkillsPageSource[];
  labelKey: string;
  Icon: LucideIcon;
  execute: (page: SkillsPageHandle | null) => void;
};

const SKILLS_PAGE_HEADER_ACTIONS: readonly SkillsPageHeaderAction[] = [
  {
    key: "refresh-repos",
    sources: ["repos"],
    labelKey: "skills.refresh",
    Icon: RefreshCw,
    execute: (page) => page?.refresh(),
  },
  {
    key: "manage-repos",
    sources: ["repos", "skillssh"],
    labelKey: "skills.repoManager",
    Icon: Settings,
    execute: (page) => page?.openRepoManager(),
  },
];

export const getSkillsPageHeaderActions = (source: SkillsPageSource) =>
  SKILLS_PAGE_HEADER_ACTIONS.filter((action) =>
    action.sources.includes(source),
  );

const SKILLSSH_PAGE_SIZE = 20;
type DiscoverableSkillItem = DiscoverableSkill & { installed: boolean };
type SkillsShDiscoveryItem = DiscoverableSkillItem & { installs?: number };

const getDiscoverySkillActionLabel = (
  skillName: string,
  actionLabel: string,
) => `${skillName} ${actionLabel}`;

const getDiscoveryGroupTitle = (
  group: SkillLibraryGroup<DiscoverableSkillItem>,
  t: ReturnType<typeof useTranslation>["t"],
) => group.name || t(group.nameTranslationKey || "skills.local");

interface DiscoverySkillListItemProps {
  skill: DiscoverableSkillItem;
  installs?: number;
  onInstall: (key: string) => Promise<boolean>;
  onUninstall: (directory: string) => Promise<void>;
}

function DiscoverySkillListItem({
  skill,
  installs,
  onInstall,
  onUninstall,
}: DiscoverySkillListItemProps) {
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
          {typeof installs === "number" ? (
            <span className="text-[11px] text-muted-foreground">
              {t("skills.skillssh.installs", { count: installs })}
            </span>
          ) : null}
        </div>
        {skill.description ? (
          <p
            className="text-xs text-muted-foreground truncate"
            title={skill.description}
          >
            {skill.description}
          </p>
        ) : null}
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        {skill.readmeUrl ? (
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
        ) : null}
        {skill.installed ? (
          <Button
            variant="outline"
            size="sm"
            onClick={handleUninstallClick}
            aria-label={getDiscoverySkillActionLabel(
              skill.name,
              t("skills.installed"),
            )}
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
}

/**
 * Skills 发现面板
 * 用于浏览和安装来自仓库或 skills.sh 的 Skills
 */
export const SkillsPage = forwardRef<SkillsPageHandle, SkillsPageProps>(
  ({ initialApp = "claude", onSourceChange }, ref) => {
    const { t } = useTranslation();
    const [repoManagerOpen, setRepoManagerOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [filterRepo, setFilterRepo] = useState<string>("all");
    const [filterStatus, setFilterStatus] = useState<
      "all" | "installed" | "uninstalled"
    >("all");
    const [expandedGroups, setExpandedGroups] = useState<
      Record<string, boolean>
    >({});

    // skills.sh 搜索状态
    const [searchSource, setSearchSource] = useState<SkillsPageSource>("repos");
    const [skillsShInput, setSkillsShInput] = useState("");
    const [skillsShQuery, setSkillsShQuery] = useState("");
    const [skillsShOffset, setSkillsShOffset] = useState(0);
    const [accumulatedResults, setAccumulatedResults] = useState<
      SkillsShDiscoverableSkill[]
    >([]);

    // currentApp 用于安装时的默认应用
    const currentApp = initialApp;

    // Queries
    const {
      data: discoverableSkills,
      isLoading: loadingDiscoverable,
      isFetching: fetchingDiscoverable,
      refetch: refetchDiscoverable,
    } = useDiscoverableSkills();
    const { data: installedSkills } = useInstalledSkills();
    const { data: repos = [], refetch: refetchRepos } = useSkillRepos();

    // skills.sh 搜索
    const {
      data: skillsShResult,
      isLoading: loadingSkillsSh,
      isFetching: fetchingSkillsSh,
      isPlaceholderData: placeholderSkillsSh,
    } = useSearchSkillsSh(skillsShQuery, SKILLSSH_PAGE_SIZE, skillsShOffset);

    // 当搜索结果返回时累积
    useEffect(() => {
      if (skillsShResult && !placeholderSkillsSh) {
        if (skillsShOffset === 0) {
          setAccumulatedResults(skillsShResult.skills);
        } else {
          setAccumulatedResults((prev) => [...prev, ...skillsShResult.skills]);
        }
      }
    }, [skillsShResult, skillsShOffset, placeholderSkillsSh]);

    // 手动提交搜索
    const handleSkillsShSearch = () => {
      const trimmed = skillsShInput.trim();
      if (trimmed.length < 2) return;
      if (trimmed === skillsShQuery && skillsShOffset === 0) return;
      setSkillsShOffset(0);
      setAccumulatedResults([]);
      setSkillsShQuery(trimmed);
    };

    // Mutations
    const installMutation = useInstallSkill();
    const addRepoMutation = useAddSkillRepo();
    const removeRepoMutation = useRemoveSkillRepo();

    // 已安装的 skill key 集合（使用 directory + repoOwner + repoName 组合判断）
    const installedKeys = useMemo(() => {
      if (!installedSkills) return new Set<string>();
      return new Set(
        installedSkills.map((s) => {
          // 构建唯一 key：directory + repoOwner + repoName
          const owner = s.repoOwner?.toLowerCase() || "";
          const name = s.repoName?.toLowerCase() || "";
          return `${s.directory.toLowerCase()}:${owner}:${name}`;
        }),
      );
    }, [installedSkills]);


    // 从可发现技能中提取所有仓库选项
    const repoOptions = useMemo(() => {
      if (!discoverableSkills) return [];
      const repoSet = new Set<string>();
      discoverableSkills.forEach((s) => {
        if (s.repoOwner && s.repoName) {
          repoSet.add(`${s.repoOwner}/${s.repoName}`);
        }
      });
      return Array.from(repoSet).sort();
    }, [discoverableSkills]);

    // 为发现列表补齐 installed 状态，供 SkillCard 使用
    const skills: DiscoverableSkillItem[] = useMemo(() => {
      if (!discoverableSkills) return [];
      return discoverableSkills.map((d) => {
        // 同时处理 / 和 \ 路径分隔符（兼容 Windows 和 Unix）
        const installName =
          d.directory.split(/[/\\]/).pop()?.toLowerCase() ||
          d.directory.toLowerCase();
        // 使用 directory + repoOwner + repoName 组合判断是否已安装
        const key = `${installName}:${d.repoOwner.toLowerCase()}:${d.repoName.toLowerCase()}`;
        return {
          ...d,
          installed: installedKeys.has(key),
        };
      });
    }, [discoverableSkills, installedKeys]);

    // 检查 skills.sh 结果的安装状态
    const isSkillsShInstalled = (skill: SkillsShDiscoverableSkill): boolean => {
      const key = `${skill.directory.toLowerCase()}:${skill.repoOwner.toLowerCase()}:${skill.repoName.toLowerCase()}`;
      return installedKeys.has(key);
    };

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

    const loading =
      searchSource === "repos"
        ? loadingDiscoverable || fetchingDiscoverable
        : false;

    useImperativeHandle(ref, () => ({
      refresh: () => {
        refetchDiscoverable();
        refetchRepos();
      },
      openRepoManager: () => setRepoManagerOpen(true),
    }));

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
        const errorMessage =
          error instanceof Error ? error.message : String(error);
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

    const handleInstall = async (key: string): Promise<boolean> => {
      let skill: DiscoverableSkill | undefined;

      if (searchSource === "skillssh") {
        const found = accumulatedResults.find((s) => s.key === key);
        if (found) {
          skill = toDiscoverableSkillFromSkillsSh(found);
        }
      } else {
        skill = discoverableSkills?.find((s) => s.key === key);
      }

      if (!skill) {
        toast.error(t("skills.notFound"));
        return false;
      }

      return installSkill(skill);
    };

    const handleInstallGroup = async <TSkill extends DiscoverableSkillItem>(
      group: SkillLibraryGroup<TSkill>,
    ) => {
      let installedCount = 0;
      for (const skill of group.skills) {
        if (!skill.installed) {
          const installed = await handleInstall(skill.key);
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

    const handleUninstall = async (_directory: string) => {
      // 在发现面板中，不支持卸载，需要在主面板中操作
      toast.info(t("skills.uninstallInMainPanel"));
    };

    const handleAddRepo = async (repo: SkillRepo) => {
      try {
        await addRepoMutation.mutateAsync(repo);
        // Await discovery so we can report the real count
        const { data: freshSkills } = await refetchDiscoverable();
        const count =
          freshSkills?.filter(
            (s) =>
              s.repoOwner === repo.owner &&
              s.repoName === repo.name &&
              (s.repoBranch || "main") === (repo.branch || "main"),
          ).length ?? 0;
        toast.success(
          t("skills.repo.addSuccess", {
            owner: repo.owner,
            name: repo.name,
            count,
          }),
          { closeButton: true },
        );
      } catch (error) {
        toast.error(t("common.error"), {
          description: String(error),
        });
      }
    };

    const handleRemoveRepo = async (owner: string, name: string) => {
      try {
        await removeRepoMutation.mutateAsync({ owner, name });
        toast.success(t("skills.repo.removeSuccess", { owner, name }), {
          closeButton: true,
        });
      } catch (error) {
        toast.error(t("common.error"), {
          description: String(error),
        });
      }
    };

    // 过滤技能列表（仓库模式）
    const filteredSkills = useMemo(() => {
      // 按仓库筛选
      const byRepo = skills.filter((skill) => {
        if (filterRepo === "all") return true;
        const skillRepo = `${skill.repoOwner}/${skill.repoName}`;
        return skillRepo === filterRepo;
      });

      // 按安装状态筛选
      const byStatus = byRepo.filter((skill) => {
        if (filterStatus === "installed") return skill.installed;
        if (filterStatus === "uninstalled") return !skill.installed;
        return true;
      });

      // 按搜索关键词筛选
      if (!searchQuery.trim()) return byStatus;

      const query = searchQuery.toLowerCase();
      return byStatus.filter((skill) => {
        const name = skill.name?.toLowerCase() || "";
        const repo =
          skill.repoOwner && skill.repoName
            ? `${skill.repoOwner}/${skill.repoName}`.toLowerCase()
            : "";

        return name.includes(query) || repo.includes(query);
      });
    }, [skills, searchQuery, filterRepo, filterStatus]);

    const filteredSkillGroups = useMemo(
      () =>
        createSkillLibraryGroups(filteredSkills, {
          source: "repository",
          getInstalled: (skill) => skill.installed,
        }),
      [filteredSkills],
    );

    // 是否有更多 skills.sh 结果
    const hasMoreSkillsSh =
      skillsShResult && accumulatedResults.length < skillsShResult.totalCount;
    const searchingSkillsSh =
      (loadingSkillsSh || fetchingSkillsSh) && accumulatedResults.length === 0;

    // 无仓库配置时默认切换到 skills.sh；仓库发现结果为空时仍保留仓库视图，方便手动刷新重试。
    const effectiveSource =
      searchSource === "repos" && repos.length === 0 && !loading
        ? "skillssh"
        : searchSource;

    useEffect(() => {
      onSourceChange?.(effectiveSource);
    }, [effectiveSource, onSourceChange]);

    return (
      <div className="px-6 flex flex-col flex-1 min-h-0 overflow-hidden bg-background/50">
        {/* 技能网格（可滚动详情区域） */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden animate-fade-in">
          <div className="py-4">
            {/* 搜索来源切换 + 搜索框 */}
            <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
              {/* 来源切换 */}
              <div className="inline-flex gap-1 rounded-md border border-border-default bg-background p-1 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant={effectiveSource === "repos" ? "default" : "ghost"}
                  className={
                    effectiveSource === "repos"
                      ? "shadow-sm min-w-[64px]"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted min-w-[64px]"
                  }
                  onClick={() => setSearchSource("repos")}
                >
                  {t("skills.searchSource.repos")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={effectiveSource === "skillssh" ? "default" : "ghost"}
                  className={
                    effectiveSource === "skillssh"
                      ? "shadow-sm min-w-[80px]"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted min-w-[80px]"
                  }
                  onClick={() => setSearchSource("skillssh")}
                >
                  skills.sh
                </Button>
              </div>

              {effectiveSource === "repos" ? (
                <>
                  {/* 仓库模式搜索框 */}
                  <div className="relative flex-1 min-w-0">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder={t("skills.searchPlaceholder")}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-3"
                    />
                  </div>
                  {/* 仓库筛选 */}
                  <div className="w-full md:w-56">
                    <Select value={filterRepo} onValueChange={setFilterRepo}>
                      <SelectTrigger className="bg-card border shadow-sm text-foreground">
                        <SelectValue
                          placeholder={t("skills.filter.repo")}
                          className="text-left truncate"
                        />
                      </SelectTrigger>
                      <SelectContent className="bg-card text-foreground shadow-lg max-h-64 min-w-[var(--radix-select-trigger-width)]">
                        <SelectItem
                          value="all"
                          className="text-left pr-3 [&[data-state=checked]>span:first-child]:hidden"
                        >
                          {t("skills.filter.allRepos")}
                        </SelectItem>
                        {repoOptions.map((repo) => (
                          <SelectItem
                            key={repo}
                            value={repo}
                            className="text-left pr-3 [&[data-state=checked]>span:first-child]:hidden"
                            title={repo}
                          >
                            <span className="truncate block max-w-[200px]">
                              {repo}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* 安装状态筛选 */}
                  <div className="w-full md:w-36">
                    <Select
                      value={filterStatus}
                      onValueChange={(val) =>
                        setFilterStatus(
                          val as "all" | "installed" | "uninstalled",
                        )
                      }
                    >
                      <SelectTrigger className="bg-card border shadow-sm text-foreground">
                        <SelectValue
                          placeholder={t("skills.filter.placeholder")}
                          className="text-left"
                        />
                      </SelectTrigger>
                      <SelectContent className="bg-card text-foreground shadow-lg">
                        <SelectItem
                          value="all"
                          className="text-left pr-3 [&[data-state=checked]>span:first-child]:hidden"
                        >
                          {t("skills.filter.all")}
                        </SelectItem>
                        <SelectItem
                          value="installed"
                          className="text-left pr-3 [&[data-state=checked]>span:first-child]:hidden"
                        >
                          {t("skills.filter.installed")}
                        </SelectItem>
                        <SelectItem
                          value="uninstalled"
                          className="text-left pr-3 [&[data-state=checked]>span:first-child]:hidden"
                        >
                          {t("skills.filter.uninstalled")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {searchQuery && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      {t("skills.count", { count: filteredSkills.length })}
                    </p>
                  )}
                </>
              ) : (
                <>
                  {/* skills.sh 搜索框 */}
                  <div className="relative flex-1 min-w-0">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder={t("skills.skillssh.searchPlaceholder")}
                      value={skillsShInput}
                      onChange={(e) => setSkillsShInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSkillsShSearch();
                      }}
                      className="pl-9 pr-3"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={handleSkillsShSearch}
                    disabled={
                      skillsShInput.trim().length < 2 || fetchingSkillsSh
                    }
                    className="shrink-0"
                  >
                    {fetchingSkillsSh ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    {t("skills.search")}
                  </Button>
                </>
              )}
            </div>

            {/* 内容区域 */}
            {effectiveSource === "repos" ? (
              /* ===== 仓库模式 ===== */
              loading ? (
                <div className="flex items-center justify-center h-64">
                  <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : skills.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-center">
                  <p className="text-lg font-medium text-foreground">
                    {t("skills.empty")}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t("skills.emptyDescription")}
                  </p>
                  <Button
                    variant="link"
                    onClick={() => setRepoManagerOpen(true)}
                    className="mt-3 text-sm font-normal"
                  >
                    {t("skills.addRepo")}
                  </Button>
                </div>
              ) : filteredSkills.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center">
                  <p className="text-lg font-medium text-foreground">
                    {t("skills.noResults")}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t("skills.emptyDescription")}
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-border-default">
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
                        title={getDiscoveryGroupTitle(group, t)}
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
              )
            ) : (
              /* ===== skills.sh 模式 ===== */
              <>
                {searchingSkillsSh ? (
                  <div className="flex items-center justify-center h-64">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    <span className="ml-3 text-sm text-muted-foreground">
                      {t("skills.skillssh.loading")}
                    </span>
                  </div>
                ) : skillsShQuery.length < 2 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-center">
                    <Search className="h-12 w-12 text-muted-foreground/30 mb-4" />
                    <p className="text-sm text-muted-foreground">
                      {t("skills.skillssh.searchPlaceholder")}
                    </p>
                  </div>
                ) : accumulatedResults.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-center">
                    <p className="text-lg font-medium text-foreground">
                      {t("skills.skillssh.noResults", {
                        query: skillsShQuery,
                      })}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="overflow-hidden rounded-xl border border-border-default">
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
                            title={getDiscoveryGroupTitle(group, t)}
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

                    {/* 加载更多 + 底部信息 */}
                    <div className="mt-6 flex flex-col items-center gap-2">
                      {hasMoreSkillsSh && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={fetchingSkillsSh}
                          onClick={() =>
                            setSkillsShOffset(
                              (prev) => prev + SKILLSSH_PAGE_SIZE,
                            )
                          }
                        >
                          {fetchingSkillsSh ? (
                            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                          ) : null}
                          {t("skills.skillssh.loadMore")}
                        </Button>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {t("skills.skillssh.poweredBy")}
                      </p>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* 仓库管理面板 */}
        {repoManagerOpen && (
          <RepoManagerPanel
            repos={repos}
            skills={skills}
            onAdd={handleAddRepo}
            onRemove={handleRemoveRepo}
            onClose={() => setRepoManagerOpen(false)}
          />
        )}
      </div>
    );
  },
);

SkillsPage.displayName = "SkillsPage";
