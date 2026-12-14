import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ScratchPassword } from "@/registry/coinop/ui/scratch-password";

import { installFakeAudio } from "./fake-audio";

const REDUCE = "(prefers-reduced-motion: reduce)";
const originalMatchMedia = window.matchMedia;
const originalGetContext = HTMLCanvasElement.prototype.getContext;

const stubReducedMotion = () => {
  window.matchMedia = vi.fn<(query: string) => unknown>((query: string) => ({
    addEventListener: vi.fn<() => void>(),
    addListener: vi.fn<() => void>(),
    dispatchEvent: vi.fn<() => boolean>(),
    matches: query === REDUCE,
    media: query,
    onchange: null,
    removeEventListener: vi.fn<() => void>(),
    removeListener: vi.fn<() => void>(),
  })) as unknown as typeof window.matchMedia;
};

const field = () => screen.getByLabelText("Password") as HTMLInputElement;
const toggle = (name = "Show password") => screen.getByRole("button", { name });

const Labelled = (props: React.ComponentProps<typeof ScratchPassword>) => (
  <>
    <label htmlFor="password">Password</label>
    <ScratchPassword id="password" {...props} />
  </>
);

const setup = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

const Controlled = () => {
  const [v, setV] = React.useState("");
  return (
    <>
      <Labelled value={v} onValueChange={setV} />
      <button type="button" onClick={() => setV("")}>
        Clear
      </button>
    </>
  );
};

describe(ScratchPassword, () => {
  beforeEach(() => {
    installFakeAudio();
    // jsdom has no 2D canvas; the foil paint is skipped when there is no context.
    HTMLCanvasElement.prototype.getContext = (() =>
      null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
  });

  it("should render a password input named by its label when rendered with defaults", () => {
    render(<Labelled />);
    expect(field()).toHaveAttribute("type", "password");
    expect(field()).toHaveAttribute("autoComplete", "current-password");
  });

  it("should render a named toggle button that is not pressed when hidden", () => {
    render(<Labelled />);
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(toggle()).toHaveAttribute("aria-controls", "password");
  });

  it("should use a custom name for the toggle when toggleLabel is set", () => {
    render(<Labelled toggleLabel="Peek" />);
    expect(toggle("Peek")).toBeInTheDocument();
  });

  it("should be named by aria-label when no label element is used", () => {
    const { container } = render(<ScratchPassword aria-label="Secret" />);
    expect(container.querySelector("input")).toHaveAccessibleName("Secret");
  });

  it("should call onValueChange for each typed character when typing", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Labelled onValueChange={onValueChange} />);
    await user.type(field(), "ab1");
    expect(onValueChange.mock.calls.map(([v]) => v)).toStrictEqual([
      "a",
      "ab",
      "ab1",
    ]);
    expect(field().value).toBe("ab1");
  });

  it("should accept a paste as one change when text is pasted", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Labelled onValueChange={onValueChange} />);
    await user.click(field());
    await user.paste("hunter2");
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith("hunter2");
  });

  it("should remove characters when Backspace is pressed", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Labelled defaultValue="abc" onValueChange={onValueChange} />);
    act(() => field().focus());
    field().setSelectionRange(3, 3);
    await user.keyboard("{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith("ab");
  });

  it("should show and hide the whole field when the toggle is clicked", async () => {
    const user = setup();
    const onRevealedChange = vi.fn<(revealed: boolean) => void>();
    render(<Labelled defaultValue="pw" onRevealedChange={onRevealedChange} />);
    await user.click(toggle());
    expect(field()).toHaveAttribute("type", "text");
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(onRevealedChange).toHaveBeenLastCalledWith(true);
    await user.click(toggle());
    expect(field()).toHaveAttribute("type", "password");
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(onRevealedChange).toHaveBeenLastCalledWith(false);
  });

  it("should toggle when Enter or Space is pressed on the toggle", async () => {
    const user = setup();
    render(<Labelled defaultValue="pw" />);
    act(() => toggle().focus());
    await user.keyboard("{Enter}");
    expect(field()).toHaveAttribute("type", "text");
    await user.keyboard(" ");
    expect(field()).toHaveAttribute("type", "password");
  });

  it("should start shown when defaultRevealed is set", () => {
    render(<Labelled defaultRevealed defaultValue="pw" />);
    expect(field()).toHaveAttribute("type", "text");
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
  });

  it("should not change the shown state when a controlled revealed is not updated", async () => {
    const user = setup();
    const onRevealedChange = vi.fn<(revealed: boolean) => void>();
    render(<Labelled revealed={false} onRevealedChange={onRevealedChange} />);
    await user.click(toggle());
    expect(onRevealedChange).toHaveBeenCalledWith(true);
    expect(field()).toHaveAttribute("type", "password");
  });

  it("should follow the parent when a controlled revealed is updated", () => {
    const { rerender } = render(
      <Labelled revealed={false} defaultValue="pw" />
    );
    rerender(<Labelled revealed defaultValue="pw" />);
    expect(field()).toHaveAttribute("type", "text");
    rerender(<Labelled revealed={false} defaultValue="pw" />);
    expect(field()).toHaveAttribute("type", "password");
  });

  it("should not change the value when a controlled value is not updated", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(<Labelled value="ab" onValueChange={onValueChange} />);
    act(() => field().focus());
    field().setSelectionRange(2, 2);
    await user.keyboard("c");
    expect(onValueChange).toHaveBeenCalledWith("abc");
    expect(field().value).toBe("ab");
  });

  it("should follow the parent when a controlled value is updated", async () => {
    const user = setup();
    render(<Controlled />);
    await user.type(field(), "xyz");
    expect(field().value).toBe("xyz");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(field().value).toBe("");
  });

  it("should still call a passed onChange when typing", async () => {
    const user = setup();
    const onChange =
      vi.fn<(event: React.ChangeEvent<HTMLInputElement>) => void>();
    render(<Labelled onChange={onChange} />);
    await user.type(field(), "q");
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("should not change or call back when disabled", async () => {
    const user = setup();
    const onValueChange = vi.fn<(value: string) => void>();
    const onRevealedChange = vi.fn<(revealed: boolean) => void>();
    render(
      <Labelled
        disabled
        defaultValue="pw"
        onValueChange={onValueChange}
        onRevealedChange={onRevealedChange}
      />
    );
    expect(field()).toBeDisabled();
    expect(toggle()).toBeDisabled();
    await user.type(field(), "x");
    await user.click(toggle());
    fireEvent.pointerDown(field(), { button: 0, clientX: 20, clientY: 10 });
    fireEvent.pointerMove(field(), { clientX: 90, clientY: 10 });
    fireEvent.pointerUp(field(), { clientX: 90, clientY: 10 });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onRevealedChange).not.toHaveBeenCalled();
    expect(field().value).toBe("pw");
    expect(field()).toHaveAttribute("type", "password");
  });

  it("should pass other input props through to the input", () => {
    render(
      <Labelled required placeholder="Your password" aria-invalid="true" />
    );
    expect(field()).toBeRequired();
    expect(field()).toHaveAttribute("placeholder", "Your password");
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("should post the value with a form when name is set", () => {
    render(
      <form data-testid="form">
        <Labelled name="password" defaultValue="s3cret" />
      </form>
    );
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("password")).toBe("s3cret");
  });

  it("should never put the characters in the page text while hidden", () => {
    const { container } = render(<Labelled defaultValue="zq9" />);
    expect(container).not.toHaveTextContent("zq9");
  });

  it("should still show and hide when reduced motion is on", async () => {
    stubReducedMotion();
    const user = setup();
    render(<Labelled defaultValue="pw" />);
    await user.click(toggle());
    expect(field()).toHaveAttribute("type", "text");
    await user.click(toggle());
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(field()).toHaveAttribute("type", "password");
    expect(field().value).toBe("pw");
  });

  it("should put the caret on the tapped tile when an ancestor is zoomed", () => {
    // A zoom of 1.6 like the play page: screen pixels are 1.6x layout pixels.
    const zoom = 1.6;
    const restore = [
      vi
        .spyOn(HTMLElement.prototype, "offsetWidth", "get")
        .mockImplementation(function width(this: HTMLElement) {
          return this.textContent === "0000000000" ? 108 : 355;
        }),
      // Wide enough for the text, so the field does not scroll.
      vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(355),
      vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockImplementation(function rect(this: HTMLElement) {
          const width = (this.textContent === "0000000000" ? 108 : 355) * zoom;
          return {
            bottom: 40,
            height: 40,
            left: 0,
            right: width,
            top: 0,
            width,
            x: 0,
            y: 0,
          } as DOMRect;
        }),
    ];
    render(<Labelled defaultValue="hunter2!" />);
    // Layout: 14px padding, then 16.8px per tile (10.8px glyph + 6px gap).
    // The left edge of tile 3 is at 14 + 3 * 16.8 layout px.
    const clientX = (14 + 3 * 16.8 + 2) * zoom;
    fireEvent.pointerDown(field(), { button: 0, clientX, clientY: 20 });
    fireEvent.pointerUp(field(), { clientX, clientY: 20 });
    expect(field().selectionStart).toBe(3);
    for (const spy of restore) {
      spy.mockRestore();
    }
  });
});
