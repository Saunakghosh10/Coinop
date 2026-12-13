import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { InsertCoinButtonPhase } from "@/registry/coinop/ui/insert-coin-button";
import { InsertCoinButton } from "@/registry/coinop/ui/insert-coin-button";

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

/** Coin fall is 260ms. */
const land = () =>
  act(() => {
    vi.advanceTimersByTime(300);
  });

const deferred = () => Promise.withResolvers<null>();

const status = (container: HTMLElement) =>
  container.querySelector("[aria-live]");

/** React rethrows onPress errors; keep them out of the test runner's report. */
const swallow = (event: ErrorEvent) => {
  event.preventDefault();
};

const formOf = (container: HTMLElement) => {
  const form = container.querySelector("form");
  if (!form) {
    throw new Error("form not found");
  }
  return form;
};

describe(InsertCoinButton, () => {
  let user: ReturnType<typeof userEvent.setup>;

  // jsdom has no Web Animations getter; a reload cancels the coin's animations.
  beforeAll(() => {
    Element.prototype.getAnimations ??= () => [];
  });

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("should be a button named by its label when rendered", () => {
    render(<InsertCoinButton label="Pay now" type="button" />);
    expect(screen.getByRole("button", { name: "Pay now" })).toBeInTheDocument();
  });

  it("should default its name to Insert coin when no label is given", () => {
    render(<InsertCoinButton type="button" />);
    expect(
      screen.getByRole("button", { name: "Insert coin" })
    ).toBeInTheDocument();
  });

  it("should take its name from aria-label when one passes through", () => {
    render(<InsertCoinButton aria-label="Buy credit" type="button" />);
    expect(
      screen.getByRole("button", { name: "Buy credit" })
    ).toBeInTheDocument();
  });

  it("should press when Enter is pressed on the focused button", async () => {
    const onPress = vi.fn<() => void>();
    render(<InsertCoinButton type="button" onPress={onPress} />);
    await user.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("should press when Space is pressed on the focused button", async () => {
    const onPress = vi.fn<() => void>();
    render(<InsertCoinButton type="button" onPress={onPress} />);
    await user.tab();
    await user.keyboard(" ");
    expect(onPress).toHaveBeenCalledOnce();
  });

  it("should count as a success once the coin lands when onPress returns nothing", async () => {
    const onPhaseChange = vi.fn<(phase: InsertCoinButtonPhase) => void>();
    const { container } = render(
      <InsertCoinButton type="button" onPhaseChange={onPhaseChange} />
    );
    await user.click(screen.getByRole("button"));
    expect(onPhaseChange).toHaveBeenLastCalledWith("dropping");
    await land();
    expect(onPhaseChange).toHaveBeenLastCalledWith("success");
    expect(screen.getByRole("button")).toHaveAttribute("data-phase", "success");
    expect(status(container)).toHaveTextContent("Credit 1");
  });

  it("should show pending and then success when the promise resolves", async () => {
    const job = deferred();
    const onPhaseChange = vi.fn<(phase: InsertCoinButtonPhase) => void>();
    const { container } = render(
      <InsertCoinButton
        type="button"
        onPress={() => job.promise}
        onPhaseChange={onPhaseChange}
        pendingLabel="Paying"
        successLabel="Paid"
      />
    );
    await user.click(screen.getByRole("button"));
    await land();
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("data-phase", "pending");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(status(container)).toHaveTextContent("Paying");
    await act(() => {
      job.resolve(null);
      return job.promise;
    });
    expect(onPhaseChange.mock.calls.map(([p]) => p)).toStrictEqual([
      "dropping",
      "pending",
      "success",
    ]);
    expect(button).not.toHaveAttribute("aria-busy");
    expect(status(container)).toHaveTextContent("Paid");
  });

  it("should wait for the coin to land when the promise settles early", async () => {
    const onPhaseChange = vi.fn<(phase: InsertCoinButtonPhase) => void>();
    render(
      <InsertCoinButton
        type="button"
        onPress={() => Promise.resolve()}
        onPhaseChange={onPhaseChange}
      />
    );
    await user.click(screen.getByRole("button"));
    await act(async () => {
      await Promise.resolve();
    });
    expect(onPhaseChange).toHaveBeenLastCalledWith("dropping");
    await land();
    expect(onPhaseChange).toHaveBeenLastCalledWith("success");
  });

  it("should show the error label when the promise rejects", async () => {
    const job = deferred();
    const { container } = render(
      <InsertCoinButton
        type="button"
        onPress={() => job.promise}
        errorLabel="Declined"
      />
    );
    await user.click(screen.getByRole("button"));
    await land();
    await act(() => {
      job.reject(new Error("no"));
      return job.promise.catch(() => null);
    });
    expect(screen.getByRole("button")).toHaveAttribute("data-phase", "error");
    expect(status(container)).toHaveTextContent("Declined");
  });

  it("should show the error when onPress throws", async () => {
    window.addEventListener("error", swallow);
    vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(
        <InsertCoinButton
          type="button"
          onPress={() => {
            throw new Error("boom");
          }}
        />
      );
      await user.click(screen.getByRole("button")).catch(() => {});
      await land();
      expect(screen.getByRole("button")).toHaveAttribute("data-phase", "error");
    } finally {
      window.removeEventListener("error", swallow);
    }
  });

  it("should ignore further presses and not submit while busy", async () => {
    const job = deferred();
    const onPress = vi.fn<() => Promise<null>>(() => job.promise);
    const onSubmit = vi.fn<(event: SubmitEvent) => void>((event) => {
      event.preventDefault();
    });
    const { container } = render(
      <form>
        <InsertCoinButton onPress={onPress} />
      </form>
    );
    formOf(container).addEventListener("submit", onSubmit);
    const button = screen.getByRole("button");
    await user.click(button);
    expect(onSubmit).toHaveBeenCalledOnce();
    // Dropping.
    await user.click(button);
    await land();
    // Pending.
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    expect(onPress).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(button).toHaveFocus();
  });

  it("should submit its form by default when pressed", async () => {
    const onSubmit = vi.fn<(event: SubmitEvent) => void>((event) => {
      event.preventDefault();
    });
    const { container } = render(
      <form>
        <InsertCoinButton />
      </form>
    );
    formOf(container).addEventListener("submit", onSubmit);
    await user.click(screen.getByRole("button"));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("should go back to idle after resetAfter milliseconds", async () => {
    const onPhaseChange = vi.fn<(phase: InsertCoinButtonPhase) => void>();
    render(
      <InsertCoinButton
        type="button"
        resetAfter={500}
        onPhaseChange={onPhaseChange}
      />
    );
    await user.click(screen.getByRole("button"));
    await land();
    expect(onPhaseChange).toHaveBeenLastCalledWith("success");
    await act(() => {
      // Success came 40ms into land(); 400ms more is still short of 500.
      vi.advanceTimersByTime(400);
    });
    expect(onPhaseChange).toHaveBeenLastCalledWith("success");
    await act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onPhaseChange).toHaveBeenLastCalledWith("idle");
    expect(
      screen.getByRole("button", { name: "Insert coin" })
    ).toBeInTheDocument();
  });

  it("should keep the result when resetAfter is 0", async () => {
    render(<InsertCoinButton type="button" resetAfter={0} />);
    await user.click(screen.getByRole("button"));
    await land();
    await act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByRole("button")).toHaveAttribute("data-phase", "success");
  });

  it("should press again from the success state", async () => {
    const onPress = vi.fn<() => void>();
    render(<InsertCoinButton type="button" resetAfter={0} onPress={onPress} />);
    await user.click(screen.getByRole("button"));
    await land();
    await user.click(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("button")).toHaveAttribute(
      "data-phase",
      "dropping"
    );
  });

  it("should not press or call back when disabled", async () => {
    const onPress = vi.fn<() => void>();
    const onPhaseChange = vi.fn<(phase: InsertCoinButtonPhase) => void>();
    render(
      <InsertCoinButton
        type="button"
        disabled
        onPress={onPress}
        onPhaseChange={onPhaseChange}
      />
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter} ");
    expect(onPress).not.toHaveBeenCalled();
    expect(onPhaseChange).not.toHaveBeenCalled();
  });

  it("should still reach the final state when reduced motion is on", async () => {
    reduceMotion();
    const job = deferred();
    const onPhaseChange = vi.fn<(phase: InsertCoinButtonPhase) => void>();
    render(
      <InsertCoinButton
        type="button"
        onPress={() => job.promise}
        onPhaseChange={onPhaseChange}
      />
    );
    await user.click(screen.getByRole("button"));
    await land();
    await act(() => {
      job.resolve(null);
      return job.promise;
    });
    expect(onPhaseChange).toHaveBeenLastCalledWith("success");
    expect(screen.getByRole("button")).toHaveAttribute("data-phase", "success");
  });
});
