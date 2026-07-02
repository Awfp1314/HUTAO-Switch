import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SkillLibraryGroupRow } from "@/components/skills/SkillLibraryGroupRow";

const RowHarness = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <SkillLibraryGroupRow
      title="owner-a/repo-a"
      subtitle="Branch: main"
      countLabel="2"
      statusLabel="Partially installed"
      expanded={expanded}
      expandLabel="Expand skill library"
      collapseLabel="Collapse skill library"
      onExpandedChange={setExpanded}
      actions={<button type="button">Action</button>}
    >
      <div>Child Skill</div>
    </SkillLibraryGroupRow>
  );
};

describe("SkillLibraryGroupRow", () => {
  it("renders children only while expanded", async () => {
    render(<RowHarness />);

    expect(screen.getByText("owner-a/repo-a")).toBeInTheDocument();
    expect(screen.queryByText("Child Skill")).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Expand skill library" }),
    );
    expect(screen.getByText("Child Skill")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Collapse skill library" }),
    );
    expect(screen.queryByText("Child Skill")).not.toBeInTheDocument();
  });
});
