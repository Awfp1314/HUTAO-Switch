import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

interface ColorPickerProps {
  value?: string;
  onValueChange: (color: string) => void;
  label?: string;
  presets?: string[];
}

const DEFAULT_PRESETS = [
  "#c9464f",
  "#a9343f",
  "#de6c6b",
  "#edb95a",
  "#c97826",
  "#80675f",
  "#5f2228",
  "#3a191b",
  "#f8bdb4",
  "#f3eadf",
  "#10b981",
  "#ef4444",
];

export const ColorPicker: React.FC<ColorPickerProps> = ({
  value = "#c9464f",
  onValueChange,
  label,
  presets = DEFAULT_PRESETS,
}) => {
  const { t } = useTranslation();
  const displayLabel = label ?? t("providerIcon.color", "图标颜色");
  return (
    <div className="space-y-3">
      <Label>{displayLabel}</Label>

      {/* 颜色预设 */}
      <div className="grid grid-cols-6 gap-2">
        {presets.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onValueChange(color)}
            className={cn(
              "w-full aspect-square rounded-lg border-2 transition-all",
              "hover:scale-110 hover:shadow-lg",
              value === color
                ? "border-primary ring-2 ring-primary/20"
                : "border-border",
            )}
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>

      {/* 自定义颜色输入 */}
      <div className="flex items-center gap-2">
        <Input
          type="color"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className="w-16 h-10 p-1 cursor-pointer"
        />
        <Input
          type="text"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          placeholder="#c9464f"
          className="flex-1 font-mono"
        />
      </div>
    </div>
  );
};
