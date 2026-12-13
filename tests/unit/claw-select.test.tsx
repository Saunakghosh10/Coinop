import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";

import { ClawSelect } from "@/registry/coinop/ui/claw-select";

const plans = [
  { label: "Free", value: "free" },
  { label: "Solo", value: "solo" },
  { label: "Team", value: "team" },
];

const reduceMotion = (reduce = true) => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => boolean>(),
        matches: reduce && query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const activeLabel = (listbox: HTMLElement) => {
  const id = listbox.getAttribute("aria-activedescendant");
  return id
    ? document.querySelector(`#${CSS.escape(id)}`)?.getAttribute("aria-label")
    : null;
};

const setup = (
  props: Partial<React.ComponentProps<typeof ClawSelect>> = {}
) => {
  const onValueChange = vi.fn<(value: string | null) => void>();
  const user = userEvent.setup();
  const utils = render(
    <ClawSelect
      aria-label="Plan"
      options={plans}
      onValueChange={onValueChange}
      {...props}
    />
  );
  const listbox = screen.getByRole("listbox", { name: "Plan" });
  return { ...utils, listbox, onValueChange, user };
};

describe(ClawSelect, () => {
  it("should render a named listbox with named options when given aria-label", () => {
    setup();
    expect(screen.getByRole("listbox", { name: "Plan" })).toBeInTheDocument();
    for (const plan of plans) {
      expect(
        screen.getByRole("option", { name: plan.label })
      ).toBeInTheDocument();
    }
  });

  it("should take its name from aria-labelledby when given", () => {
    render(
      <>
        <span id="plan-label">Pick a plan</span>
        <ClawSelect aria-labelledby="plan-label" options={plans} />
      </>
    );
    expect(
      screen.getByRole("listbox", { name: "Pick a plan" })
    ).toBeInTheDocument();
  });

  it("should start with nothing selected and the first option active when uncontrolled", () => {
    const { listbox } = setup();
    for (const option of screen.getAllByRole("option")) {
      expect(option).toHaveAttribute("aria-selected", "false");
    }
    expect(activeLabel(listbox)).toBe("Free");
  });

  it("should move the active option with arrow keys and clamp at the ends when navigating", async () => {
    const { listbox, onValueChange, user } = setup();
    listbox.focus();
    await user.keyboard("{ArrowRight}");
    expect(activeLabel(listbox)).toBe("Solo");
    await user.keyboard("{ArrowDown}");
    expect(activeLabel(listbox)).toBe("Team");
    await user.keyboard("{ArrowRight}");
    expect(activeLabel(listbox)).toBe("Team");
    await user.keyboard("{ArrowLeft}");
    expect(activeLabel(listbox)).toBe("Solo");
    await user.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}");
    expect(activeLabel(listbox)).toBe("Free");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should jump to the first and last options when Home and End are pressed", async () => {
    const { listbox, user } = setup();
    listbox.focus();
    await user.keyboard("{End}");
    expect(activeLabel(listbox)).toBe("Team");
    await user.keyboard("{Home}");
    expect(activeLabel(listbox)).toBe("Free");
  });

  it("should choose the active option when Enter is pressed", async () => {
    const { listbox, onValueChange, user } = setup();
    listbox.focus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("solo");
    expect(screen.getByRole("option", { name: "Solo" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  it("should choose the active option when Space is pressed", async () => {
    const { listbox, onValueChange, user } = setup();
    listbox.focus();
    await user.keyboard("{End}[Space]");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("team");
    expect(screen.getByRole("option", { name: "Team" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  it("should not call onValueChange again when the selected option is chosen again", async () => {
    const { listbox, onValueChange, user } = setup({ defaultValue: "solo" });
    expect(activeLabel(listbox)).toBe("Solo");
    listbox.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("option", { name: "Solo" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should select an option when it is clicked", async () => {
    const { onValueChange, user } = setup();
    await user.click(screen.getByRole("option", { name: "Team" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("team");
    expect(screen.getByRole("option", { name: "Team" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  it("should ignore unrelated keys when they are pressed", async () => {
    const { listbox, onValueChange, user } = setup();
    listbox.focus();
    await user.keyboard("a{Tab}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should keep the controlled value until the parent changes it when controlled", async () => {
    const { onValueChange, user, rerender } = setup({ value: "free" });
    await user.click(screen.getByRole("option", { name: "Team" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("team");
    expect(screen.getByRole("option", { name: "Free" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    rerender(
      <ClawSelect
        aria-label="Plan"
        options={plans}
        value="team"
        onValueChange={onValueChange}
      />
    );
    expect(screen.getByRole("option", { name: "Team" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  it("should select nothing when the controlled value is null", () => {
    setup({ value: null });
    for (const option of screen.getAllByRole("option")) {
      expect(option).toHaveAttribute("aria-selected", "false");
    }
  });

  it("should post the value through a hidden input when name is set", async () => {
    const { container, user } = setup({ name: "plan" });
    const hidden = container.querySelector<HTMLInputElement>(
      'input[type="hidden"][name="plan"]'
    );
    expect(hidden).toHaveValue("");
    await user.click(screen.getByRole("option", { name: "Solo" }));
    expect(hidden).toHaveValue("solo");
  });

  it("should not change or call back when disabled", async () => {
    const { listbox, onValueChange, user } = setup({ disabled: true });
    expect(listbox).toHaveAttribute("aria-disabled", "true");
    expect(listbox).toHaveAttribute("tabindex", "-1");
    listbox.focus();
    await user.keyboard("{ArrowRight}{Enter}");
    await user.click(screen.getByRole("option", { name: "Team" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(activeLabel(listbox)).toBe("Free");
    for (const option of screen.getAllByRole("option")) {
      expect(option).toHaveAttribute("aria-selected", "false");
    }
  });

  it("should keep aria-activedescendant valid when the options shrink", async () => {
    const { listbox, user, rerender } = setup();
    listbox.focus();
    await user.keyboard("{End}");
    rerender(<ClawSelect aria-label="Plan" options={plans.slice(0, 1)} />);
    expect(activeLabel(listbox)).toBe("Free");
  });

  it("should render no active descendant and ignore keys when there are no options", async () => {
    const onValueChange = vi.fn<(value: string | null) => void>();
    const user = userEvent.setup();
    render(
      <ClawSelect
        aria-label="Empty"
        options={[]}
        onValueChange={onValueChange}
      />
    );
    const listbox = screen.getByRole("listbox", { name: "Empty" });
    expect(listbox).not.toHaveAttribute("aria-activedescendant");
    listbox.focus();
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should still select the option when reduced motion is on", async () => {
    reduceMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { listbox, onValueChange, user } = setup();
      listbox.focus();
      await user.keyboard("{ArrowRight}");
      expect(activeLabel(listbox)).toBe("Solo");
      await user.keyboard("{Enter}");
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith("solo");
      expect(screen.getByRole("option", { name: "Solo" })).toHaveAttribute(
        "aria-selected",
        "true"
      );
    } finally {
      vi.useRealTimers();
      // The setup's matchMedia is itself a vi.fn, so put the default back.
      reduceMotion(false);
    }
  });
});
