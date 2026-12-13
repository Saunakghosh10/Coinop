import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { CoinDropToggle } from "@/registry/coinop/ui/coin-drop-toggle";

const reduceMotion = () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => boolean>(),
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const lamp = (container: HTMLElement) => container.querySelector("[data-lit]");

describe(CoinDropToggle, () => {
  // jsdom has no Web Animations getter; the component cancels running coins.
  beforeAll(() => {
    Element.prototype.getAnimations ??= () => [];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("should expose a switch named by aria-label when rendered", () => {
    render(<CoinDropToggle aria-label="Night mode" />);
    const sw = screen.getByRole("switch", { name: "Night mode" });
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("should be named by a label element when given an id", () => {
    render(
      <>
        <label htmlFor="cdt">Sound</label>
        <CoinDropToggle id="cdt" />
      </>
    );
    expect(screen.getByRole("switch", { name: "Sound" })).toBeInTheDocument();
  });

  it("should be named by aria-labelledby when it is given", () => {
    render(
      <>
        <span id="lbl">Autosave</span>
        <CoinDropToggle aria-labelledby="lbl" aria-label="ignored" />
      </>
    );
    expect(
      screen.getByRole("switch", { name: "Autosave" })
    ).toBeInTheDocument();
  });

  it("should reach the switch with Tab when tabbing through the page", async () => {
    const user = userEvent.setup();
    render(<CoinDropToggle aria-label="Night mode" />);
    await user.tab();
    expect(screen.getByRole("switch")).toHaveFocus();
  });

  it("should toggle with Space when the switch is focused", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    render(
      <CoinDropToggle
        aria-label="Night mode"
        onCheckedChange={onCheckedChange}
      />
    );
    await user.tab();
    await user.keyboard(" ");
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    await user.keyboard(" ");
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  it("should toggle with Enter when the switch is focused", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    render(
      <CoinDropToggle
        aria-label="Night mode"
        onCheckedChange={onCheckedChange}
      />
    );
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onCheckedChange).toHaveBeenCalledOnce();
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("should toggle when clicked with a pointer", async () => {
    const user = userEvent.setup();
    render(<CoinDropToggle aria-label="Night mode" />);
    await user.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("should start on when defaultChecked is true", () => {
    render(<CoinDropToggle aria-label="Night mode" defaultChecked />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("should announce onLabel and offLabel when the state changes", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CoinDropToggle
        aria-label="Night mode"
        onLabel="Lights on"
        offLabel="Lights off"
      />
    );
    const region = container.querySelector("[aria-live]");
    expect(region).not.toBeNull();
    await user.click(screen.getByRole("switch"));
    expect(region).toHaveTextContent("Lights on");
    await user.click(screen.getByRole("switch"));
    expect(region).toHaveTextContent("Lights off");
  });

  it("should keep its controlled state and only report when checked is controlled", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    render(
      <CoinDropToggle
        aria-label="Night mode"
        checked={false}
        onCheckedChange={onCheckedChange}
      />
    );
    await user.click(screen.getByRole("switch"));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "false");
  });

  it("should follow the parent when a controlled value changes", async () => {
    const user = userEvent.setup();
    const Controlled = () => {
      const [on, setOn] = React.useState(false);
      return (
        <>
          <CoinDropToggle
            aria-label="Night mode"
            checked={on}
            onCheckedChange={setOn}
          />
          <button type="button" onClick={() => setOn(true)}>
            force on
          </button>
        </>
      );
    };
    const { container } = render(<Controlled />);
    await user.click(screen.getByRole("button", { name: "force on" }));
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    // A change that is not a press moves the lever straight away.
    expect(lamp(container)).not.toBeNull();
  });

  it("should not change or call back when disabled", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    render(
      <CoinDropToggle
        aria-label="Night mode"
        disabled
        onCheckedChange={onCheckedChange}
      />
    );
    const sw = screen.getByRole("switch");
    expect(sw).toBeDisabled();
    await user.click(sw);
    sw.focus();
    await user.keyboard(" {Enter}");
    expect(onCheckedChange).not.toHaveBeenCalled();
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("should post value with a form only when on and a name is given", async () => {
    const user = userEvent.setup();
    render(
      <form aria-label="settings">
        <CoinDropToggle aria-label="Night mode" name="night" value="yes" />
      </form>
    );
    const form = screen.getByRole("form", {
      name: "settings",
    }) as HTMLFormElement;
    expect(new FormData(form).get("night")).toBeNull();
    await user.click(screen.getByRole("switch"));
    expect(new FormData(form).get("night")).toBe("yes");
  });

  it("should light the lamp after the coin lands when pressed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { container } = render(<CoinDropToggle aria-label="Night mode" />);
    await user.click(screen.getByRole("switch"));
    await act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(lamp(container)).not.toBeNull();
    await user.click(screen.getByRole("switch"));
    await act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(lamp(container)).toBeNull();
  });

  it("should reach the final state at once when reduced motion is on", async () => {
    reduceMotion();
    const user = userEvent.setup();
    const onCheckedChange = vi.fn<(checked: boolean) => void>();
    const { container } = render(
      <CoinDropToggle
        aria-label="Night mode"
        onCheckedChange={onCheckedChange}
      />
    );
    await user.click(screen.getByRole("switch"));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    // No coin fall to wait for: the lamp is lit synchronously.
    expect(lamp(container)).not.toBeNull();
  });
});
