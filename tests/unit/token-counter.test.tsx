import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TokenCounter } from "@/registry/coinop/ui/token-counter";

import { installFakeAudio } from "./fake-audio";

const reduceMotion = () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        addEventListener: vi.fn<() => void>(),
        addListener: vi.fn<() => void>(),
        dispatchEvent: vi.fn<() => void>(),
        matches: query.includes("prefers-reduced-motion: reduce"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn<() => void>(),
        removeListener: vi.fn<() => void>(),
      }) as unknown as MediaQueryList
  );
};

const field = (name = "Note") => screen.getByRole("textbox", { name });
const liveRegion = () => screen.getByRole("status");
const counterOf = (el: HTMLElement) => {
  const ids = el.getAttribute("aria-describedby")?.split(" ") ?? [];
  return document.querySelector(`#${CSS.escape(ids[0] ?? "")}`);
};

describe(TokenCounter, () => {
  beforeEach(() => {
    installFakeAudio();
  });

  it("should expose a named textbox when given aria-label", () => {
    render(<TokenCounter aria-label="Note" />);
    expect(field()).toBeInTheDocument();
  });

  it("should take its name from a label when linked with htmlFor", () => {
    render(
      <>
        <label htmlFor="note">Message</label>
        <TokenCounter id="note" />
      </>
    );
    expect(field("Message")).toBeInTheDocument();
  });

  it("should describe the field with the token counter when rendered", () => {
    render(<TokenCounter aria-label="Note" limit={200} perToken={10} />);
    expect(counterOf(field())).toHaveTextContent("20 tokens left");
    expect(screen.getByText("1 token = 10 characters")).toBeInTheDocument();
  });

  it("should keep a caller's aria-describedby when one is passed", () => {
    render(
      <>
        <p id="extra">Extra help</p>
        <TokenCounter aria-label="Note" aria-describedby="extra" />
      </>
    );
    const ids = field().getAttribute("aria-describedby")?.split(" ");
    expect(ids).toContain("extra");
    expect(ids).toHaveLength(2);
  });

  it("should spend a token when the first character of a token is typed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <TokenCounter
        aria-label="Note"
        limit={30}
        perToken={10}
        onValueChange={onValueChange}
      />
    );
    await user.type(field(), "a");
    expect(onValueChange).toHaveBeenLastCalledWith("a");
    expect(counterOf(field())).toHaveTextContent("2 tokens left");
    await user.type(field(), "bcdefghij");
    expect(counterOf(field())).toHaveTextContent("2 tokens left");
    await user.type(field(), "k");
    expect(counterOf(field())).toHaveTextContent("1 token left");
  });

  it("should put tokens back when Backspace deletes text", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <TokenCounter
        aria-label="Note"
        limit={30}
        perToken={10}
        defaultValue="abcdefghijk"
        onValueChange={onValueChange}
      />
    );
    expect(counterOf(field())).toHaveTextContent("1 token left");
    await user.click(field());
    await user.keyboard("{End}{Backspace}");
    expect(onValueChange).toHaveBeenLastCalledWith("abcdefghij");
    expect(counterOf(field())).toHaveTextContent("2 tokens left");
  });

  it("should move focus on when Tab is pressed", async () => {
    const user = userEvent.setup();
    render(
      <>
        <TokenCounter aria-label="Note" />
        <button type="button">Send</button>
      </>
    );
    await user.click(field());
    await user.tab();
    expect(screen.getByRole("button", { name: "Send" })).toHaveFocus();
  });

  it("should spend several tokens at once when text is pasted", async () => {
    const user = userEvent.setup();
    render(<TokenCounter aria-label="Note" limit={50} perToken={10} />);
    await user.click(field());
    await user.paste("x".repeat(21));
    expect(field()).toHaveValue("x".repeat(21));
    expect(counterOf(field())).toHaveTextContent("2 tokens left");
  });

  it("should allow typing past the limit and mark the field invalid when not enforced", async () => {
    const user = userEvent.setup();
    render(<TokenCounter aria-label="Note" limit={5} perToken={1} />);
    await user.type(field(), "abcdefg");
    expect(field()).toHaveValue("abcdefg");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(counterOf(field())).toHaveTextContent("2 characters over");
    expect(liveRegion()).toHaveTextContent("Over the limit.");
  });

  it("should say 1 character over in the singular when one character over", async () => {
    const user = userEvent.setup();
    render(<TokenCounter aria-label="Note" limit={3} perToken={1} />);
    await user.type(field(), "abcd");
    expect(counterOf(field())).toHaveTextContent("1 character over");
  });

  it("should announce coming back within the limit when text is deleted under it", async () => {
    const user = userEvent.setup();
    render(
      <TokenCounter
        aria-label="Note"
        limit={3}
        perToken={1}
        defaultValue="abcd"
      />
    );
    expect(field()).toHaveAttribute("aria-invalid", "true");
    await user.click(field());
    await user.keyboard("{End}{Backspace}");
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(counterOf(field())).toHaveTextContent("Out of tokens");
    expect(liveRegion()).toHaveTextContent("Back within the limit.");
  });

  it("should announce each of the last warnAt tokens and running out when typing", async () => {
    const user = userEvent.setup();
    render(
      <TokenCounter aria-label="Note" limit={5} perToken={1} warnAt={2} />
    );
    await user.type(field(), "ab");
    expect(liveRegion()).toBeEmptyDOMElement();
    await user.type(field(), "c");
    expect(liveRegion()).toHaveTextContent("2 tokens left.");
    await user.type(field(), "d");
    expect(liveRegion()).toHaveTextContent("1 token left.");
    await user.type(field(), "e");
    expect(liveRegion()).toHaveTextContent("Out of tokens.");
    expect(counterOf(field())).toHaveTextContent("Out of tokens");
  });

  it("should stop text at the limit when enforce is set", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    render(
      <TokenCounter
        aria-label="Note"
        limit={5}
        perToken={1}
        enforce
        onValueChange={onValueChange}
      />
    );
    expect(field()).toHaveAttribute("maxLength", "5");
    await user.type(field(), "abcdefgh");
    expect(field()).toHaveValue("abcde");
    expect(onValueChange).toHaveBeenLastCalledWith("abcde");
    expect(onValueChange).toHaveBeenCalledTimes(5);
    expect(field()).not.toHaveAttribute("aria-invalid");
  });

  it("should round a fractional last token up when the limit is not a multiple of perToken", async () => {
    const user = userEvent.setup();
    render(<TokenCounter aria-label="Note" limit={10} perToken={3} />);
    expect(counterOf(field())).toHaveTextContent("4 tokens left");
    await user.type(field(), "abcdefghi");
    expect(counterOf(field())).toHaveTextContent("1 token left");
    await user.type(field(), "j");
    expect(counterOf(field())).toHaveTextContent("Out of tokens");
  });

  it("should treat perToken below 1 as one character per token when given an invalid rate", () => {
    render(<TokenCounter aria-label="Note" limit={4} perToken={0} />);
    expect(screen.getByText("1 token = 1 character")).toBeInTheDocument();
    expect(counterOf(field())).toHaveTextContent("4 tokens left");
  });

  it("should floor a fractional perToken and limit when given decimals", () => {
    render(<TokenCounter aria-label="Note" limit={9.9} perToken={3.7} />);
    expect(screen.getByText("1 token = 3 characters")).toBeInTheDocument();
    expect(counterOf(field())).toHaveTextContent("3 tokens left");
  });

  it("should keep a budget of at least one character when limit is 0", () => {
    render(<TokenCounter aria-label="Note" limit={0} perToken={1} />);
    expect(counterOf(field())).toHaveTextContent("1 token left");
  });

  it("should draw at most 40 coins when the budget is large", () => {
    const { container } = render(
      <TokenCounter aria-label="Note" limit={1000} perToken={1} />
    );
    const tube = container.querySelector('[aria-hidden="true"]');
    expect(tube?.firstElementChild?.children).toHaveLength(40);
  });

  it("should report changes but keep showing the controlled value when value is passed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    const onChange =
      vi.fn<(event: React.ChangeEvent<HTMLTextAreaElement>) => void>();
    const { rerender } = render(
      <TokenCounter
        aria-label="Note"
        value="abc"
        onValueChange={onValueChange}
        onChange={onChange}
      />
    );
    await user.type(field(), "d");
    expect(onValueChange).toHaveBeenLastCalledWith("abcd");
    expect(onChange).toHaveBeenCalledOnce();
    expect(field()).toHaveValue("abc");
    rerender(
      <TokenCounter
        aria-label="Note"
        value="abcd"
        onValueChange={onValueChange}
      />
    );
    expect(field()).toHaveValue("abcd");
  });

  it("should follow a parent's state when used controlled", async () => {
    const user = userEvent.setup();
    const Controlled = () => {
      const [value, setValue] = React.useState("");
      return (
        <TokenCounter
          aria-label="Note"
          limit={20}
          perToken={10}
          value={value}
          onValueChange={setValue}
        />
      );
    };
    render(<Controlled />);
    await user.type(field(), "hello");
    expect(field()).toHaveValue("hello");
    expect(counterOf(field())).toHaveTextContent("1 token left");
  });

  it("should start from defaultValue when uncontrolled", () => {
    render(
      <TokenCounter
        aria-label="Note"
        limit={20}
        perToken={10}
        defaultValue="hi"
      />
    );
    expect(field()).toHaveValue("hi");
    expect(counterOf(field())).toHaveTextContent("1 token left");
  });

  it("should not change or call back when disabled", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn<(value: string) => void>();
    const onChange =
      vi.fn<(event: React.ChangeEvent<HTMLTextAreaElement>) => void>();
    render(
      <TokenCounter
        aria-label="Note"
        disabled
        onValueChange={onValueChange}
        onChange={onChange}
      />
    );
    expect(field()).toBeDisabled();
    await user.type(field(), "abc");
    expect(field()).toHaveValue("");
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("should mark the field invalid when status is error", () => {
    render(<TokenCounter aria-label="Note" status="error" />);
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("should post its text with a form when given a name", async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <TokenCounter aria-label="Note" name="note" />
      </form>
    );
    await user.type(field(), "hey");
    const data = new FormData(screen.getByTestId("form") as HTMLFormElement);
    expect(data.get("note")).toBe("hey");
  });

  it("should still reach the over-limit state when reduced motion is on", async () => {
    reduceMotion();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const animate = vi.spyOn(Element.prototype, "animate");
      render(<TokenCounter aria-label="Note" limit={2} perToken={1} />);
      await user.type(field(), "abc");
      await act(async () => {
        vi.advanceTimersByTime(500);
        await Promise.resolve();
      });
      expect(field()).toHaveValue("abc");
      expect(field()).toHaveAttribute("aria-invalid", "true");
      expect(counterOf(field())).toHaveTextContent("1 character over");
      expect(liveRegion()).toHaveTextContent("Over the limit.");
      // The shake is skipped with reduced motion.
      expect(animate).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
