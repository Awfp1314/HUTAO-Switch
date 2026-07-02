import React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AppId } from "@/lib/api/types";
import { APP_IDS, APP_ICON_MAP } from "@/config/appConfig";

interface AppToggleGroupProps {
  apps: Partial<Record<AppId, boolean | "mixed" | undefined>>;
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

        return (
          <Tooltip key={app}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onToggle(app, mixed ? true : !enabled)}
                aria-pressed={mixed ? "mixed" : enabled}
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
