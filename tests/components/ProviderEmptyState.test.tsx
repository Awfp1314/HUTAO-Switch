import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProviderEmptyState } from "@/components/providers/ProviderEmptyState";

describe("ProviderEmptyState", () => {
  it("shows an install prompt instead of provider actions when the tool is not installed", () => {
    const handleInstall = vi.fn();

    render(
      <ProviderEmptyState
        appId="opencode"
        installState={{
          isMissing: true,
          isInstalling: false,
          toolDisplayName: "OpenCode",
          onInstall: handleInstall,
        }}
        onCreate={vi.fn()}
        onImport={vi.fn()}
      />,
    );

    expect(screen.getByText("provider.toolNotInstalled")).toBeInTheDocument();
    expect(
      screen.getByText("provider.toolNotInstalledDescription"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "provider.importCurrent" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "provider.addProvider" }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "settings.toolInstall" }),
    );

    expect(handleInstall).toHaveBeenCalledTimes(1);
  });
});
