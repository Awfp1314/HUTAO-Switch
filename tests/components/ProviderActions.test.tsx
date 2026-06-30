import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProviderActions } from "@/components/providers/ProviderActions";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => {
      const labels: Record<string, string> = {
        "provider.enable": "启用",
        "provider.inUse": "使用中",
      };
      return labels[key] ?? options?.defaultValue ?? key;
    },
  }),
}));

const noop = vi.fn();

describe("ProviderActions", () => {
  it("OpenCode 已在配置中的供应商同时显示启用和移除按钮", () => {
    render(
      <ProviderActions
        appId="opencode"
        isCurrent={false}
        isInConfig={true}
        onSetAsDefault={noop}
        onSwitch={noop}
        onEdit={noop}
        onDuplicate={noop}
        onDelete={noop}
        onRemoveFromConfig={noop}
      />,
    );

    expect(screen.getByRole("button", { name: /启用/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /移除/ })).toBeInTheDocument();
  });
});
