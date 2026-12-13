import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UseShakeOptions } from "@/registry/game-feel/hooks/use-shake";
import { useShake } from "@/registry/game-feel/hooks/use-shake";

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

const EmailForm = ({
  attach = true,
  ...options
}: UseShakeOptions & { attach?: boolean }) => {
  const [ref, shake] = useShake<HTMLFormElement>(options);
  const [invalid, setInvalid] = React.useState(false);
  return (
    <form
      aria-label="Sign up"
      ref={attach ? ref : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        const email = new FormData(event.currentTarget).get("email");
        if (!String(email).includes("@")) {
          setInvalid(true);
          shake();
        }
      }}
    >
      <label>
        Email
        <input name="email" aria-invalid={invalid} />
      </label>
      {invalid ? <p>Enter a valid email</p> : null}
      <button type="submit">Join</button>
    </form>
  );
};

const offsets = (frames: Keyframe[]) =>
  frames.map((frame) =>
    Number(/translateX\((-?[\d.]+)px\)/.exec(String(frame.transform))?.[1])
  );

describe(useShake, () => {
  let animate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    animate = vi.spyOn(Element.prototype, "animate");
  });

  afterEach(() => {
    vi.mocked(window.matchMedia).mockReset();
    vi.useRealTimers();
  });

  it("should leave the form and its controls with accessible names when attached", () => {
    render(<EmailForm />);
    expect(screen.getByRole("form", { name: "Sign up" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Email" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join" })).toBeInTheDocument();
  });

  it("should not move when nothing calls shake", () => {
    render(<EmailForm />);
    expect(animate).not.toHaveBeenCalled();
  });

  it("should shake the form when submitted invalid with the keyboard", async () => {
    const user = userEvent.setup();
    render(<EmailForm />);
    await user.type(
      screen.getByRole("textbox", { name: "Email" }),
      "nope{Enter}"
    );

    expect(animate).toHaveBeenCalledOnce();
    expect(animate.mock.contexts[0]).toBe(
      screen.getByRole("form", { name: "Sign up" })
    );
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute(
      "aria-invalid",
      "true"
    );
    expect(screen.getByText("Enter a valid email")).toBeInTheDocument();
  });

  it("should not shake when the input is valid", async () => {
    const user = userEvent.setup();
    render(<EmailForm />);
    await user.type(screen.getByRole("textbox", { name: "Email" }), "a@b.co");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(animate).not.toHaveBeenCalled();
  });

  it("should move 6px side to side, smaller each time, and stop where it started by default", async () => {
    const user = userEvent.setup();
    render(<EmailForm />);
    await user.click(screen.getByRole("button", { name: "Join" }));

    const xs = offsets(animate.mock.calls[0]?.[0] as Keyframe[]);
    for (const [i, x] of [0, -6, 4.8, -3, 1.5, 0].entries()) {
      expect(xs[i]).toBeCloseTo(x);
    }
    expect(xs).toHaveLength(6);
    // Alternating direction with shrinking amplitude.
    const swings = xs.slice(1, -1);
    for (let i = 1; i < swings.length; i += 1) {
      const now = swings[i] ?? Number.NaN;
      const before = swings[i - 1] ?? Number.NaN;
      expect(Math.sign(now)).toBe(-Math.sign(before));
      expect(Math.abs(now)).toBeLessThan(Math.abs(before));
    }
    expect(xs.at(0)).toBe(0);
    expect(xs.at(-1)).toBe(0);
  });

  it("should scale the travel when a custom distance is given", async () => {
    const user = userEvent.setup();
    render(<EmailForm distance={10} />);
    await user.click(screen.getByRole("button", { name: "Join" }));
    const xs = offsets(animate.mock.calls[0]?.[0] as Keyframe[]);
    for (const [i, x] of [0, -10, 8, -5, 2.5, 0].entries()) {
      expect(xs[i]).toBeCloseTo(x);
    }
  });

  it("should restart the shake when it fails again quickly", async () => {
    const user = userEvent.setup();
    render(<EmailForm />);
    const join = screen.getByRole("button", { name: "Join" });
    await user.click(join);
    await user.click(join);
    expect(animate).toHaveBeenCalledTimes(2);
  });

  it("should still shake when the sound is turned off", async () => {
    const user = userEvent.setup();
    render(<EmailForm sound={null} />);
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(animate).toHaveBeenCalledOnce();
  });

  it("should not throw when shake runs before the ref is attached", async () => {
    const user = userEvent.setup();
    render(<EmailForm attach={false} />);
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(animate).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a valid email")).toBeInTheDocument();
  });

  it("should dim instead of moving when reduced motion is preferred", async () => {
    stubReducedMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<EmailForm />);
    await user.type(screen.getByRole("textbox", { name: "Email" }), "x{Enter}");

    expect(animate).toHaveBeenCalledOnce();
    const frames = animate.mock.calls[0]?.[0] as Keyframe[];
    expect(frames.every((frame) => frame.transform === undefined)).toBeTruthy();
    expect(frames.map((frame) => frame.opacity)).toStrictEqual([1, 0.55, 1]);
    // The error state still arrives.
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAttribute(
      "aria-invalid",
      "true"
    );
  });
});
