import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PachinkoRadio } from "@/registry/coinop/ui/pachinko-radio";
import type { PachinkoRadioOption } from "@/registry/coinop/ui/pachinko-radio";

const OPTIONS: PachinkoRadioOption[] = [
  { label: "Standard", value: "standard" },
  { label: "Express", value: "express" },
  { label: "Overnight", value: "overnight" },
];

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

/**
 * The setup stub never fires `onfinish`. This one finishes each animation
 * after its duration, like a browser would, so the ball can land.
 */
const stubFinishingAnimate = () => {
  vi.spyOn(Element.prototype, "animate").mockImplementation(
    function animate(_frames, options) {
      const duration =
        typeof options === "number" ? options : Number(options?.duration ?? 0);
      let timer = 0;
      const anim = {
        addEventListener: () => {},
        cancel: () => {
          window.clearTimeout(timer);
        },
        finished: Promise.resolve(),
        onfinish: null as null | (() => void),
      };
      timer = window.setTimeout(() => anim.onfinish?.(), duration);
      return anim as unknown as Animation;
    }
  );
};

const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

describe(PachinkoRadio, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("should render a named radiogroup with named radios when given options", () => {
    render(<PachinkoRadio options={OPTIONS} aria-label="Shipping" />);
    expect(
      screen.getByRole("radiogroup", { name: "Shipping" })
    ).toBeInTheDocument();
    for (const option of OPTIONS) {
      expect(
        screen.getByRole("radio", { name: option.label })
      ).not.toBeChecked();
    }
  });

  it("should name the group 'Options' when no label is given", () => {
    render(<PachinkoRadio options={OPTIONS} />);
    expect(
      screen.getByRole("radiogroup", { name: "Options" })
    ).toBeInTheDocument();
  });

  it("should name the group from another element when aria-labelledby is set", () => {
    render(
      <>
        <h2 id="ship-heading">Delivery speed</h2>
        <PachinkoRadio options={OPTIONS} aria-labelledby="ship-heading" />
      </>
    );
    expect(
      screen.getByRole("radiogroup", { name: "Delivery speed" })
    ).toBeInTheDocument();
  });

  it("should put the id on the first radio when id is set", () => {
    render(
      <>
        <label htmlFor="speed">Speed</label>
        <PachinkoRadio options={OPTIONS} id="speed" />
      </>
    );
    expect(screen.getAllByRole("radio")[0]).toHaveAttribute("id", "speed");
  });

  it("should pick a slot and call onValueChange when a slot is clicked", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<PachinkoRadio options={OPTIONS} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("radio", { name: "Express" }));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("express");
    expect(screen.getByRole("radio", { name: "Express" })).toBeChecked();
  });

  it("should not call onValueChange again when the picked slot is clicked again", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={OPTIONS}
        defaultValue="express"
        onValueChange={onValueChange}
      />
    );
    await user.click(screen.getByRole("radio", { name: "Express" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should focus the first slot on Tab when nothing is picked", async () => {
    const user = setup();
    render(<PachinkoRadio options={OPTIONS} />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Standard" })).toHaveFocus();
  });

  it("should focus the picked slot on Tab when a value is set", async () => {
    const user = setup();
    render(<PachinkoRadio options={OPTIONS} defaultValue="overnight" />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Overnight" })).toHaveFocus();
  });

  it("should pick the next slot when ArrowRight or ArrowDown is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={OPTIONS}
        defaultValue="standard"
        onValueChange={onValueChange}
      />
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Express" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Express" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Overnight" })).toBeChecked();
    expect(onValueChange.mock.calls).toStrictEqual([
      ["express"],
      ["overnight"],
    ]);
  });

  it("should pick the previous slot when ArrowLeft or ArrowUp is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={OPTIONS}
        defaultValue="overnight"
        onValueChange={onValueChange}
      />
    );
    await user.tab();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "Express" })).toBeChecked();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("radio", { name: "Standard" })).toBeChecked();
    expect(onValueChange.mock.calls).toStrictEqual([["express"], ["standard"]]);
  });

  it("should wrap round to the first slot when ArrowRight is pressed on the last", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={OPTIONS}
        defaultValue="overnight"
        onValueChange={onValueChange}
      />
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Standard" })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith("standard");
  });

  it("should pick the focused slot when Space is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<PachinkoRadio options={OPTIONS} onValueChange={onValueChange} />);
    await user.tab();
    expect(screen.getByRole("radio", { name: "Standard" })).not.toBeChecked();
    await user.keyboard(" ");
    expect(screen.getByRole("radio", { name: "Standard" })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith("standard");
  });

  it("should skip a disabled option when arrowing past it", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={[OPTIONS[0], { ...OPTIONS[1], disabled: true }, OPTIONS[2]]}
        defaultValue="standard"
        onValueChange={onValueChange}
      />
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Overnight" })).toBeChecked();
    expect(onValueChange).toHaveBeenCalledWith("overnight");
    expect(onValueChange).not.toHaveBeenCalledWith("express");
  });

  it("should not pick a disabled option when it is clicked", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={[OPTIONS[0], { ...OPTIONS[1], disabled: true }]}
        onValueChange={onValueChange}
      />
    );
    await user.click(screen.getByRole("radio", { name: "Express" }));
    expect(screen.getByRole("radio", { name: "Express" })).not.toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("should change nothing and call nothing when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={OPTIONS}
        defaultValue="standard"
        disabled
        onValueChange={onValueChange}
      />
    );
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toBeDisabled();
    }
    await user.click(screen.getByRole("radio", { name: "Express" }));
    await user.tab();
    await user.keyboard("{ArrowRight} ");
    expect(screen.getByRole("radio", { name: "Standard" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Express" })).not.toBeChecked();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("radiogroup")).toHaveAttribute(
      "aria-disabled",
      "true"
    );
  });

  it("should keep the controlled value when a slot is picked but the parent does not update", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <PachinkoRadio
        options={OPTIONS}
        value="standard"
        onValueChange={onValueChange}
      />
    );
    await user.click(screen.getByRole("radio", { name: "Overnight" }));
    expect(onValueChange).toHaveBeenCalledWith("overnight");
    expect(screen.getByRole("radio", { name: "Standard" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Overnight" })).not.toBeChecked();
  });

  it("should follow the controlled value when the parent updates it", async () => {
    const user = setup();
    const Controlled = () => {
      const [value, setValue] = React.useState<string | null>(null);
      return (
        <>
          <PachinkoRadio
            options={OPTIONS}
            value={value}
            onValueChange={setValue}
          />
          <button type="button" onClick={() => setValue(null)}>
            Reset
          </button>
        </>
      );
    };
    render(<Controlled />);
    await user.click(screen.getByRole("radio", { name: "Express" }));
    expect(screen.getByRole("radio", { name: "Express" })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Reset" }));
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).not.toBeChecked();
    }
  });

  it("should post the picked value with a form when name is set", async () => {
    const user = setup();
    render(
      <form data-testid="form">
        <PachinkoRadio options={OPTIONS} name="speed" />
      </form>
    );
    await user.click(screen.getByRole("radio", { name: "Overnight" }));
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("speed")).toBe("overnight");
  });

  it("should mark every radio required and the group aria-required when required", () => {
    render(<PachinkoRadio options={OPTIONS} required />);
    expect(screen.getByRole("radiogroup")).toHaveAttribute(
      "aria-required",
      "true"
    );
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toBeRequired();
    }
  });

  it("should mark the group invalid when status is error", () => {
    const { rerender } = render(<PachinkoRadio options={OPTIONS} />);
    expect(screen.getByRole("radiogroup")).not.toHaveAttribute("aria-invalid");
    rerender(<PachinkoRadio options={OPTIONS} status="error" />);
    expect(screen.getByRole("radiogroup")).toHaveAttribute(
      "aria-invalid",
      "true"
    );
  });

  it("should announce where the ball landed when the drop finishes", async () => {
    stubFinishingAnimate();
    const user = setup();
    render(<PachinkoRadio options={OPTIONS} />);
    await user.click(screen.getByRole("radio", { name: "Express" }));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText("Landed on Express")).toBeInTheDocument();
  });

  it("should land the ball at once and announce it when reduced motion is on", async () => {
    stubReducedMotion(true);
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<PachinkoRadio options={OPTIONS} onValueChange={onValueChange} />);
    await user.click(screen.getByRole("radio", { name: "Overnight" }));
    expect(onValueChange).toHaveBeenCalledWith("overnight");
    expect(screen.getByRole("radio", { name: "Overnight" })).toBeChecked();
    expect(screen.getByText("Landed on Overnight")).toBeInTheDocument();
  });
});
