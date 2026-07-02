import type { ReactNode } from "react";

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
  actions?: ReactNode;
  children: ReactNode;
  isLast?: boolean;
}

export function SkillLibraryGroupRow({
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
}: SkillLibraryGroupRowProps) {
  const toggleLabel = expanded ? collapseLabel : expandLabel;

  return (
    <div className={!isLast ? "border-b border-border-default" : ""}>
      <div className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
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

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-foreground">
              {title}
            </span>
            <Badge
              variant="outline"
              className="h-4 shrink-0 border-border-default px-1.5 py-0 text-[10px]"
            >
              {countLabel}
            </Badge>
            {statusLabel ? (
              <Badge
                variant="outline"
                className={`h-4 shrink-0 px-1.5 py-0 text-[10px] ${statusClassName || ""}`}
              >
                {statusLabel}
              </Badge>
            ) : null}
          </div>
          {subtitle ? (
            <p className="truncate text-xs text-muted-foreground" title={subtitle}>
              {subtitle}
            </p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex flex-shrink-0 items-center gap-2">{actions}</div>
        ) : null}
      </div>

      {expanded ? (
        <div className="border-t border-border-default bg-background/35">
          {children}
        </div>
      ) : null}
    </div>
  );
}
