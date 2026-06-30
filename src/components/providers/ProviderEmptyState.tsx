import { Download, Loader2, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import type { AppId } from "@/lib/api/types";

interface ProviderInstallState {
  isMissing: boolean;
  isInstalling: boolean;
  toolDisplayName: string;
  onInstall: () => void;
}

interface ProviderEmptyStateProps {
  appId: AppId;
  onCreate?: () => void;
  onImport?: () => void;
  installState?: ProviderInstallState;
}

export function ProviderEmptyState({
  appId,
  onCreate,
  onImport,
  installState,
}: ProviderEmptyStateProps) {
  const { t } = useTranslation();
  const showSnippetHint =
    appId === "claude" || appId === "codex" || appId === "gemini";
  const showInstallPrompt = installState?.isMissing === true;

  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-accent/35 bg-card/30 p-10 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-accent/15 ring-1 ring-accent/25">
        <Users className="h-7 w-7 text-primary" />
      </div>
      <h3 className="text-lg font-semibold">
        {showInstallPrompt
          ? t("provider.toolNotInstalled", {
              tool: installState.toolDisplayName,
            })
          : t("provider.noProviders")}
      </h3>
      <p className="mt-2 max-w-lg text-sm text-muted-foreground">
        {showInstallPrompt
          ? t("provider.toolNotInstalledDescription", {
              tool: installState.toolDisplayName,
            })
          : t("provider.noProvidersDescription")}
      </p>
      {!showInstallPrompt && showSnippetHint && (
        <p className="mt-1 max-w-lg text-sm text-muted-foreground">
          {t("provider.noProvidersDescriptionSnippet")}
        </p>
      )}
      <div className="mt-6 flex flex-col items-center gap-2">
        {showInstallPrompt ? (
          <Button
            size="sm"
            variant="outline"
            className="h-7 gap-1.5 text-xs"
            onClick={installState.onInstall}
            disabled={installState.isInstalling}
          >
            {installState.isInstalling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {t("settings.toolInstall")}
          </Button>
        ) : onImport ? (
          <Button onClick={onImport}>
            <Download className="mr-2 h-4 w-4" />
            {appId === "claude-desktop"
              ? t("provider.importFromClaude")
              : t("provider.importCurrent")}
          </Button>
        ) : null}
        {!showInstallPrompt && onCreate && (
          <Button variant={onImport ? "outline" : "default"} onClick={onCreate}>
            {t("provider.addProvider")}
          </Button>
        )}
      </div>
    </div>
  );
}
