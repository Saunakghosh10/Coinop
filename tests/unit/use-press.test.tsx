import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UsePressOptions } from "@/registry/game-feel/hooks/use-press";
import { usePress } from "@/registry/game-feel/hooks/use-press";

const REDUCE = "(prefers-reduced-motion: reduce)";

// setup.ts installs matchMedia as a vi.fn; mockReset in afterEach puts its
// default (no reduced motion) back.
const stubReducedMotion = () => {
  vi.mocked(window.matchMedia).mockImplementation(
    (query: string) =>
      ({
        addEventListener() {},
        addListener() {},
        dispatchEvent: () => false,
        matches: query === REDUCE,
        media: query,
        onchange: null,
        removeEventListener() {},
        removeListener() {},
      }) as unknown as MediaQueryList
  );
};

const PressButton = ({
  onClick,
  ...options
}: UsePressOptions & { onClick?: () => void }) => {
  const press = usePress<HTMLButtonElement>(options);
  return (
    <button type="button" ref={press} onClick={onClick}>
      Save
    </button>
  );
};

type Frames = Keyframe[];

describe(usePress, () => {
  let animate: ReturnType<typeof vi.spyOn>;
  const cancels: ReturnType<typeof vi.fn>[] = [];

  beforeEach(() => {
    cancels.length = 0;
    animate = vi.spyOn(Element.prototype, "animate").mockImplementation(() => {
      const cancel = vi.fn<() => void>();
      cancels.push(cancel);
      return {
        addEventListener() {},
        cancel,
        finished: Promise.resolve(),
        removeEventListener() {},
      } as unknown as Animation;
    });
  });

  afterEach(() => {
    vi.mocked(window.matchMedia).mockReset();
    vi.useRealTimers();
  });

  const framesOf = (call: number) => animate.mock.calls[call]?.[0] as Frames;

  it("should render the element with its accessible name when the hook is attached", () => {
    render(<PressButton />);
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("should squash on Enter down and spring back on Enter up when using the keyboard", async () => {
    const user = userEvent.setup();
    render(<PressButton />);
    const button = screen.getByRole("button", { name: "Save" });
    button.focus();

    await user.keyboard("{Enter>}");
    expect(animate).toHaveBeenCalledOnce();
    expect(framesOf(0)).toStrictEqual([{ transform: "scale(0.97)" }]);
    expect(animate.mock.contexts[0]).toBe(button);

    await user.keyboard("{/Enter}");
    expect(animate).toHaveBeenCalledTimes(2);
    expect(framesOf(1)).toStrictEqual([
      { transform: "scale(0.97)" },
      { transform: "scale(1)" },
    ]);
  });

  it("should squash on Space down and spring back on Space up when using the keyboard", async () => {
    const user = userEvent.setup();
    render(<PressButton />);
    screen.getByRole("button", { name: "Save" }).focus();

    await user.keyboard("[Space>]");
    expect(framesOf(0)).toStrictEqual([{ transform: "scale(0.97)" }]);
    await user.keyboard("[/Space]");
    expect(framesOf(1)).toStrictEqual([
      { transform: "scale(0.97)" },
      { transform: "scale(1)" },
    ]);
  });

  it("should not press again when the key repeats while held", () => {
    render(<PressButton />);
    const button = screen.getByRole("button", { name: "Save" });

    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyDown(button, { key: "Enter", repeat: true });
    fireEvent.keyDown(button, { key: "Enter", repeat: true });
    expect(animate).toHaveBeenCalledOnce();
  });

  it("should ignore other keys when they are pressed", async () => {
    const user = userEvent.setup();
    render(<PressButton />);
    screen.getByRole("button", { name: "Save" }).focus();

    await user.keyboard("a{Tab}{ArrowDown}");
    expect(animate).not.toHaveBeenCalled();
  });

  it("should squash and release when clicked with the primary pointer button", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn<() => void>();
    render(<PressButton onClick={onClick} />);

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(animate).toHaveBeenCalledTimes(2);
    expect(framesOf(0)).toStrictEqual([{ transform: "scale(0.97)" }]);
    expect(framesOf(1)).toStrictEqual([
      { transform: "scale(0.97)" },
      { transform: "scale(1)" },
    ]);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("should not press when the secondary pointer button is used", async () => {
    const user = userEvent.setup();
    render(<PressButton />);

    await user.pointer({
      keys: "[MouseRight]",
      target: screen.getByRole("button", { name: "Save" }),
    });
    expect(animate).not.toHaveBeenCalled();
  });

  it("should release when the pointer leaves or the element loses focus while pressed", () => {
    render(<PressButton />);
    const button = screen.getByRole("button", { name: "Save" });

    fireEvent.pointerDown(button, { button: 0 });
    fireEvent.pointerLeave(button);
    expect(animate).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(button, { key: " " });
    fireEvent.blur(button);
    expect(animate).toHaveBeenCalledTimes(4);
    expect(framesOf(3)).toStrictEqual([
      { transform: "scale(0.97)" },
      { transform: "scale(1)" },
    ]);
  });

  it("should not release twice when it is already up", () => {
    render(<PressButton />);
    const button = screen.getByRole("button", { name: "Save" });

    fireEvent.pointerUp(button);
    fireEvent.keyUp(button, { key: "Enter" });
    expect(animate).not.toHaveBeenCalled();
  });

  it("should retarget the running release when pressed again during it", () => {
    render(<PressButton />);
    const button = screen.getByRole("button", { name: "Save" });

    fireEvent.pointerDown(button, { button: 0 });
    fireEvent.pointerUp(button);
    fireEvent.pointerDown(button, { button: 0 });
    expect(animate).toHaveBeenCalledTimes(3);
    // The release animation (second) is cancelled by the new press.
    expect(cancels[1]).toHaveBeenCalledWith();
  });

  it("should clamp the squash to 0.95 when the scale is below the range", () => {
    render(<PressButton scale={0.5} />);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Save" }), {
      button: 0,
    });
    expect(framesOf(0)).toStrictEqual([{ transform: "scale(0.95)" }]);
  });

  it("should clamp the squash to 0.98 when the scale is above the range", () => {
    render(<PressButton scale={1.4} />);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Save" }), {
      button: 0,
    });
    expect(framesOf(0)).toStrictEqual([{ transform: "scale(0.98)" }]);
  });

  it("should keep an in-range scale when it is between 0.95 and 0.98", () => {
    render(<PressButton scale={0.96} />);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Save" }), {
      button: 0,
    });
    expect(framesOf(0)).toStrictEqual([{ transform: "scale(0.96)" }]);
  });

  it("should not animate when disabled", async () => {
    const user = userEvent.setup();
    render(<PressButton disabled />);
    const button = screen.getByRole("button", { name: "Save" });

    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}[Space]");
    expect(animate).not.toHaveBeenCalled();
  });

  it("should start pressing again when disabled is turned off", () => {
    const { rerender } = render(<PressButton disabled />);
    const button = screen.getByRole("button", { name: "Save" });
    fireEvent.pointerDown(button, { button: 0 });
    expect(animate).not.toHaveBeenCalled();

    rerender(<PressButton disabled={false} />);
    fireEvent.pointerUp(button);
    fireEvent.pointerDown(button, { button: 0 });
    expect(animate).toHaveBeenCalledOnce();
  });

  it("should not move the element when reduced motion is preferred", async () => {
    stubReducedMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onClick = vi.fn<() => void>();
    render(<PressButton onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Save" });

    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    expect(animate).not.toHaveBeenCalled();
    // The press itself still lands.
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("should stop listening when the element unmounts", () => {
    const Toggle = ({ show }: { show: boolean }) => {
      const press = usePress<HTMLButtonElement>();
      return show ? (
        <button type="button" ref={press}>
          Save
        </button>
      ) : null;
    };
    const { rerender } = render(<Toggle show />);
    const button = screen.getByRole("button", { name: "Save" });
    rerender(<Toggle show={false} />);

    fireEvent.pointerDown(button, { button: 0 });
    expect(animate).not.toHaveBeenCalled();
  });

  it("should work under StrictMode without doubling the press", () => {
    render(
      <React.StrictMode>
        <PressButton />
      </React.StrictMode>
    );
    fireEvent.pointerDown(screen.getByRole("button", { name: "Save" }), {
      button: 0,
    });
    expect(animate).toHaveBeenCalledOnce();
  });
});
