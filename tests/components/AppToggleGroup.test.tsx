import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AppToggleGroup } from "@/components/common/AppToggleGroup";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("AppToggleGroup", () => {
  it("clicks mixed aggregate state to enabled", async () => {
    const onToggle = vi.fn();

    render(
      <TooltipProvider>
        <AppToggleGroup
          apps={{ codex: "mixed" }}
          appIds={["codex"]}
          onToggle={onToggle}
        />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Codex" }));

    expect(onToggle).toHaveBeenCalledWith("codex", true);
  });

  it("clicks enabled state to disabled", async () => {
    const onToggle = vi.fn();

    render(
      <TooltipProvider>
        <AppToggleGroup
          apps={{ codex: true }}
          appIds={["codex"]}
          onToggle={onToggle}
        />
      </TooltipProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Codex" }));

    expect(onToggle).toHaveBeenCalledWith("codex", false);
  });
});
