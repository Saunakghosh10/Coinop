import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MouseEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JuicyButton } from "@/registry/game-feel/ui/juicy-button";

import { installFakeAudio } from "./fake-audio";

const REDUCE = "(prefers-reduced-motion: reduce)";
const originalMatchMedia = window.matchMedia;

// Replaced outright (not spied): setup's matchMedia is itself a vi.fn.
const noop = () => {};

const stubReducedMotion = () => {
  window.matchMedia = (query: string) =>
    ({
      addEventListener: noop,
      addListener: noop,
      dispatchEvent: () => false,
      matches: query === REDUCE,
      media: query,
      onchange: null,
      removeEventListener: noop,
      removeListener: noop,
    }) as unknown as MediaQueryList;
};

const deferred = () => Promise.withResolvers<null>();

const setup = () =>
  userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

const status = () => screen.getByRole("status");

describe(JuicyButton, () => {
  beforeEach(() => {
    installFakeAudio();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
  });

  it("should render a button named by its children when idle", () => {
    render(<JuicyButton>Save changes</JuicyButton>);
    const button = screen.getByRole("button", { name: "Save changes" });
    expect(button).toHaveAttribute("data-phase", "idle");
    expect(button).not.toHaveAttribute("aria-busy");
    expect(status()).toHaveTextContent("");
  });

  it("should call onPress once when clicked", async () => {
    const onPress = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>();
    const user = setup();
    render(<JuicyButton onPress={onPress}>Save</JuicyButton>);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onPress).toHaveBeenCalledOnce();
    expect(onPress.mock.calls[0][0]).toHaveProperty("type", "click");
  });

  it("should call onPress when Enter or Space is pressed", async () => {
    const onPress = vi.fn<(event: MouseEvent<HTMLButtonElement>) => void>();
    const user = setup();
    render(<JuicyButton onPress={onPress}>Save</JuicyButton>);
    const button = screen.getByRole("button", { name: "Save" });
    button.focus();
    await user.keyboard("{Enter}");
    expect(onPress).toHaveBeenCalledOnce();
    await user.keyboard(" ");
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("should stay idle when onPress returns nothing", async () => {
    const user = setup();
    render(<JuicyButton onPress={noop}>Save</JuicyButton>);
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    expect(button).toHaveAttribute("data-phase", "idle");
    expect(status()).toHaveTextContent("");
  });

  it("should show pending then success then reset when the promise resolves", async () => {
    const job = deferred();
    const user = setup();
    render(<JuicyButton onPress={() => job.promise}>Save</JuicyButton>);
    const button = screen.getByRole("button", { name: "Save" });

    await user.click(button);
    expect(button).toHaveAttribute("data-phase", "pending");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(status()).toHaveTextContent("Working");
    expect(button).toHaveAccessibleName("Working");

    await act(async () => {
      job.resolve(null);
      await Promise.resolve();
    });
    expect(button).toHaveAttribute("data-phase", "success");
    expect(button).not.toHaveAttribute("aria-busy");
    expect(status()).toHaveTextContent("Done");
    expect(button).toHaveAccessibleName("Done");

    act(() => {
      vi.advanceTimersByTime(1399);
    });
    expect(button).toHaveAttribute("data-phase", "success");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(button).toHaveAttribute("data-phase", "idle");
    expect(button).toHaveAccessibleName("Save");
    expect(status()).toHaveTextContent("");
  });

  it("should show the error then reset when the promise rejects", async () => {
    const job = deferred();
    const user = setup();
    render(
      <JuicyButton onPress={() => job.promise} resetAfter={500}>
        Save
      </JuicyButton>
    );
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    await act(async () => {
      job.reject(new Error("nope"));
      await Promise.resolve();
    });
    expect(button).toHaveAttribute("data-phase", "error");
    expect(status()).toHaveTextContent("Something went wrong");
    expect(button).toHaveAccessibleName("Something went wrong");

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(button).toHaveAttribute("data-phase", "idle");
  });

  it("should ignore presses when a promise is pending", async () => {
    const job = deferred();
    const onPress = vi.fn<() => Promise<null>>(() => job.promise);
    const user = setup();
    render(<JuicyButton onPress={onPress}>Save</JuicyButton>);
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    expect(onPress).toHaveBeenCalledOnce();
    await act(async () => {
      job.resolve(null);
      await Promise.resolve();
    });
  });

  it("should start a new press and cancel the old reset when pressed again after success", async () => {
    let calls = 0;
    const jobs = [deferred(), deferred()];
    const user = setup();
    render(
      <JuicyButton
        onPress={() => {
          const job = jobs[calls];
          calls += 1;
          return job.promise;
        }}
        resetAfter={1000}
      >
        Save
      </JuicyButton>
    );
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    await act(async () => {
      jobs[0].resolve(null);
      await Promise.resolve();
    });
    expect(button).toHaveAttribute("data-phase", "success");

    await user.click(button);
    expect(button).toHaveAttribute("data-phase", "pending");
    // The first reset would have fired here; it must not knock pending back to idle.
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(button).toHaveAttribute("data-phase", "pending");
    await act(async () => {
      jobs[1].resolve(null);
      await Promise.resolve();
    });
    expect(button).toHaveAttribute("data-phase", "success");
  });

  it("should use custom labels when they are given", async () => {
    const job = deferred();
    const user = setup();
    render(
      <JuicyButton
        onPress={() => job.promise}
        pendingLabel="Saving"
        successLabel="Saved"
        errorLabel="Retry"
      >
        Save
      </JuicyButton>
    );
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    expect(button).toHaveTextContent("Saving");
    await act(async () => {
      job.reject(new Error("nope"));
      await Promise.resolve();
    });
    expect(button).toHaveTextContent("Retry");
  });

  it("should not call onPress or change phase when disabled", async () => {
    const onPress = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const user = setup();
    render(
      <JuicyButton onPress={onPress} disabled>
        Save
      </JuicyButton>
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBeDisabled();
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter} ");
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toHaveAttribute("data-phase", "idle");
  });

  it("should reach success and reset when reduced motion is on", async () => {
    stubReducedMotion();
    const job = deferred();
    const user = setup();
    render(<JuicyButton onPress={() => job.promise}>Save</JuicyButton>);
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    await act(async () => {
      job.resolve(null);
      await Promise.resolve();
    });
    expect(button).toHaveAttribute("data-phase", "success");
    expect(status()).toHaveTextContent("Done");
    act(() => {
      vi.advanceTimersByTime(1400);
    });
    expect(button).toHaveAttribute("data-phase", "idle");
  });

  it("should not throw when it unmounts while a promise is pending", async () => {
    const job = deferred();
    const errors = vi.spyOn(console, "error");
    const user = setup();
    const { unmount } = render(
      <JuicyButton onPress={() => job.promise}>Save</JuicyButton>
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    unmount();
    await act(async () => {
      job.resolve(null);
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(errors).not.toHaveBeenCalled();
  });

  it("should stay quiet and still work when every sound is null", async () => {
    const job = deferred();
    const user = setup();
    render(
      <JuicyButton
        onPress={() => job.promise}
        sounds={{ error: null, press: null, success: null }}
      >
        Save
      </JuicyButton>
    );
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    await act(async () => {
      job.reject(new Error("nope"));
      await Promise.resolve();
    });
    expect(button).toHaveAttribute("data-phase", "error");
  });
});
