import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { play } from "@/registry/coinop/lib/coinop";
import { MarqueeField } from "@/registry/coinop/ui/marquee-field";

vi.mock(import("@/registry/coinop/lib/coinop"), async (importOriginal) => ({
  ...(await importOriginal()),
  play: vi.fn<typeof play>(),
}));

const stubReducedMotion = (reduce: boolean) => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => void>(),
        matches: reduce && query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const bulbs = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>("[data-state]"),
];
const bulbStates = (container: HTMLElement) =>
  new Set(bulbs(container).map((b) => b.dataset.state));

const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

describe(MarqueeField, () => {
  beforeEach(() => {
    // jsdom has no Web Animations getAnimations; nothing is running anyway.
    Element.prototype.getAnimations ??= () => [];
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("should name the field from the sign label when wrapping one input", () => {
    render(
      <MarqueeField label="Player name">
        <input />
      </MarqueeField>
    );
    const input = screen.getByRole("textbox", { name: "Player name" });
    expect(input).toHaveAttribute("id");
  });

  it("should keep the child's own id when it has one", () => {
    render(
      <MarqueeField label="Email">
        <input id="email" />
      </MarqueeField>
    );
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute(
      "id",
      "email"
    );
  });

  it("should tie the label to htmlFor when there is more than one child", () => {
    render(
      <MarqueeField label="Code" htmlFor="code">
        <span>#</span>
        <input id="code" />
      </MarqueeField>
    );
    expect(screen.getByRole("textbox", { name: "Code" })).toHaveAttribute(
      "id",
      "code"
    );
  });

  it("should describe the field with the description and the message", () => {
    render(
      <MarqueeField label="Name" description="Three letters" message="Too long">
        <input />
      </MarqueeField>
    );
    expect(
      screen.getByRole("textbox", { name: "Name" })
    ).toHaveAccessibleDescription("Three letters Too long");
  });

  it("should keep the child's own aria-describedby when it adds its ids", () => {
    render(
      <>
        <span id="hint">Hint</span>
        <MarqueeField label="Name" description="Help">
          <input aria-describedby="hint" />
        </MarqueeField>
      </>
    );
    expect(screen.getByRole("textbox")).toHaveAccessibleDescription(
      "Hint Help"
    );
  });

  it("should not describe the field when there is no description or message", () => {
    render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    expect(screen.getByRole("textbox")).not.toHaveAttribute("aria-describedby");
  });

  it("should focus the field when the label is clicked", async () => {
    const user = setup();
    render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    await user.click(screen.getByText("Name"));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
  });

  it("should pass every key through to the field when typing", async () => {
    const user = setup();
    const onChange = vi.fn<() => void>();
    render(
      <MarqueeField label="Name">
        <input onChange={onChange} />
      </MarqueeField>
    );
    await user.tab();
    await user.keyboard("ABC{Backspace}");
    expect(screen.getByRole("textbox")).toHaveValue("AB");
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it("should warm the bulbs on focus and turn them off when focus leaves", async () => {
    const user = setup();
    const { container } = render(
      <>
        <MarqueeField label="Name">
          <input />
        </MarqueeField>
        <button type="button">Elsewhere</button>
      </>
    );
    expect(bulbStates(container)).toStrictEqual(new Set(["off"]));
    await user.tab();
    expect(bulbStates(container)).toStrictEqual(new Set(["warm"]));
    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    expect(bulbStates(container)).toStrictEqual(new Set(["off"]));
  });

  it("should stay warm when focus moves between controls inside the field", async () => {
    const user = setup();
    const { container } = render(
      <MarqueeField label="Date" htmlFor="d">
        <input id="d" />
        <button type="button">Pick</button>
      </MarqueeField>
    );
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "Pick" })).toHaveFocus();
    expect(bulbStates(container)).toStrictEqual(new Set(["warm"]));
  });

  it("should mark the field invalid and light the bulbs red when status is error", () => {
    const { container, rerender } = render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    expect(screen.getByRole("textbox")).not.toHaveAttribute("aria-invalid");
    rerender(
      <MarqueeField label="Name" status="error" message="Taken">
        <input />
      </MarqueeField>
    );
    expect(screen.getByRole("textbox")).toBeInvalid();
    expect(bulbStates(container)).toStrictEqual(new Set(["error"]));
    expect(screen.getByText("Taken")).toHaveAttribute("aria-live", "polite");
  });

  it("should keep the child's own aria-invalid when status is error", () => {
    render(
      <MarqueeField label="Name" status="error">
        <input aria-invalid={false} />
      </MarqueeField>
    );
    expect(screen.getByRole("textbox")).toHaveAttribute(
      "aria-invalid",
      "false"
    );
  });

  it("should light the bulbs for success and reset them when status goes back to idle", () => {
    const { container, rerender } = render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    rerender(
      <MarqueeField label="Name" status="success" message="Looks good">
        <input />
      </MarqueeField>
    );
    expect(bulbStates(container)).toStrictEqual(new Set(["success"]));
    expect(screen.getByRole("textbox")).not.toHaveAttribute("aria-invalid");
    rerender(
      <MarqueeField label="Name" status="idle">
        <input />
      </MarqueeField>
    );
    expect(bulbStates(container)).toStrictEqual(new Set(["off"]));
  });

  it("should stop the success chase sounds when the status turns to error mid-chase", () => {
    const { rerender } = render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    rerender(
      <MarqueeField label="Name" status="success">
        <input />
      </MarqueeField>
    );
    rerender(
      <MarqueeField label="Name" status="error">
        <input />
      </MarqueeField>
    );
    vi.mocked(play).mockClear();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(vi.mocked(play)).not.toHaveBeenCalled();
  });

  it("should show a Required note without setting required on the field when required", () => {
    render(
      <MarqueeField label="Name" required>
        <input />
      </MarqueeField>
    );
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).not.toBeRequired();
  });

  it("should draw 12 bulbs per edge plus one per side when bulbs is not set", () => {
    const { container } = render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    expect(bulbs(container)).toHaveLength(26);
    for (const bulb of bulbs(container)) {
      expect(bulb).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("should use at least 4 bulbs per edge when bulbs is too small", () => {
    const { container } = render(
      <MarqueeField label="Name" bulbs={1}>
        <input />
      </MarqueeField>
    );
    expect(bulbs(container)).toHaveLength(10);
  });

  it("should round a fractional bulb count when bulbs is not whole", () => {
    const { container } = render(
      <MarqueeField label="Name" bulbs={6.6}>
        <input />
      </MarqueeField>
    );
    expect(bulbs(container)).toHaveLength(16);
  });

  it("should fall back to the default bulb count when bulbs is not finite", () => {
    const { container, rerender } = render(
      <MarqueeField label="Name" bulbs={Number.NaN}>
        <input />
      </MarqueeField>
    );
    expect(bulbs(container)).toHaveLength(26);
    rerender(
      <MarqueeField label="Name" bulbs={Number.POSITIVE_INFINITY}>
        <input />
      </MarqueeField>
    );
    expect(bulbs(container)).toHaveLength(26);
  });

  it("should reach the final bulb state when reduced motion is on", () => {
    stubReducedMotion(true);
    const { container, rerender } = render(
      <MarqueeField label="Name">
        <input />
      </MarqueeField>
    );
    rerender(
      <MarqueeField label="Name" status="success" message="Saved">
        <input />
      </MarqueeField>
    );
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(bulbStates(container)).toStrictEqual(new Set(["success"]));
    expect(screen.getByText("Saved")).toBeInTheDocument();
    rerender(
      <MarqueeField label="Name" status="error" message="Nope">
        <input />
      </MarqueeField>
    );
    expect(bulbStates(container)).toStrictEqual(new Set(["error"]));
    expect(screen.getByRole("textbox")).toBeInvalid();
  });
});
