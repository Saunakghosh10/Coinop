import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SlingshotSubmit } from "@/registry/coinop/ui/slingshot-submit";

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

const deferred = () => Promise.withResolvers<boolean>();

const live = (container: HTMLElement) =>
  container.querySelector("[aria-live]") as HTMLElement;

const setup = (
  props: Partial<React.ComponentProps<typeof SlingshotSubmit>> = {}
) => {
  const onSubmit = vi.fn<() => unknown>();
  const user = userEvent.setup({
    advanceTimers: (ms) => vi.advanceTimersByTime(ms),
  });
  const utils = render(<SlingshotSubmit onSubmit={onSubmit} {...props} />);
  const button = screen.getByRole("button", { name: props.label ?? "Send" });
  return { ...utils, button, onSubmit, user };
};

describe(SlingshotSubmit, () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
    // The setup's matchMedia is itself a vi.fn, so spyOn changes it for
    // every later test. Put the default (no preference) back.
    reduceMotion(false);
  });

  describe("with reduced motion", () => {
    beforeEach(() => {
      reduceMotion();
    });

    it("should render a named submit button with the hint when idle", () => {
      const { button } = setup();
      expect(button).toHaveAttribute("type", "submit");
      expect(button).not.toHaveAttribute("aria-disabled");
      expect(screen.getByText("Pull back and let go")).toBeInTheDocument();
    });

    it("should use the label as the accessible name when label is given", () => {
      setup({ label: "Send message" });
      expect(
        screen.getByRole("button", { name: "Send message" })
      ).toBeInTheDocument();
    });

    it("should call onSubmit once and announce success when clicked", async () => {
      const { button, container, onSubmit, user } = setup();
      expect(live(container)).toHaveTextContent("");
      await user.click(button);
      expect(onSubmit).toHaveBeenCalledOnce();
      await waitFor(() => {
        expect(live(container)).toHaveTextContent("Sent");
      });
    });

    it("should call onSubmit when Enter is pressed", async () => {
      const { button, onSubmit, user } = setup();
      button.focus();
      await user.keyboard("{Enter}");
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("should call onSubmit when Space is pressed", async () => {
      const { button, onSubmit, user } = setup();
      button.focus();
      await user.keyboard(" ");
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("should submit the surrounding form once when there is no onSubmit", async () => {
      const handleSubmit = vi.fn<(event: React.FormEvent) => void>((event) =>
        event.preventDefault()
      );
      const user = userEvent.setup({
        advanceTimers: (ms) => vi.advanceTimersByTime(ms),
      });
      render(
        <form onSubmit={handleSubmit}>
          <SlingshotSubmit />
        </form>
      );
      await user.click(screen.getByRole("button", { name: "Send" }));
      expect(handleSubmit).toHaveBeenCalledOnce();
    });

    it("should show pending and ignore clicks while the promise is pending", async () => {
      const task = deferred();
      const { button, container, onSubmit, user } = setup();
      onSubmit.mockReturnValue(task.promise);
      await user.click(button);
      await waitFor(() => {
        expect(live(container)).toHaveTextContent("Sending");
      });
      expect(button).toHaveAttribute("aria-disabled", "true");
      await user.click(button);
      await user.keyboard("{Enter}");
      expect(onSubmit).toHaveBeenCalledOnce();
      await act(async () => {
        task.resolve(true);
        await task.promise;
      });
      expect(live(container)).toHaveTextContent("Sent");
    });

    it("should announce the error and allow another shot when the promise rejects", async () => {
      const task = deferred();
      const { button, container, onSubmit, user } = setup({
        errorLabel: "Nope",
      });
      onSubmit.mockReturnValueOnce(task.promise);
      await user.click(button);
      await act(async () => {
        task.reject(new Error("offline"));
        await expect(task.promise).rejects.toThrow("offline");
      });
      expect(live(container)).toHaveTextContent("Nope");
      expect(button).not.toHaveAttribute("aria-disabled");
      await user.click(button);
      expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it("should use custom pending and success labels when given", async () => {
      const task = deferred();
      const { button, container, onSubmit, user } = setup({
        pendingLabel: "Posting",
        successLabel: "Posted",
      });
      onSubmit.mockReturnValue(task.promise);
      await user.click(button);
      await waitFor(() => {
        expect(live(container)).toHaveTextContent("Posting");
      });
      await act(async () => {
        task.resolve(true);
        await task.promise;
      });
      expect(live(container)).toHaveTextContent("Posted");
    });

    it("should reload after resetAfter so it can fire again", async () => {
      const { button, container, onSubmit, user } = setup({ resetAfter: 500 });
      await user.click(button);
      expect(live(container)).toHaveTextContent("Sent");
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      await waitFor(() => {
        expect(live(container)).toHaveTextContent("");
      });
      expect(screen.getByText("Pull back and let go")).toBeInTheDocument();
      await user.click(button);
      expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it("should keep the sent state when resetAfter is 0", async () => {
      const { button, container, onSubmit, user } = setup({ resetAfter: 0 });
      await user.click(button);
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(live(container)).toHaveTextContent("Sent");
      expect(button).toHaveAttribute("aria-disabled", "true");
      await user.click(button);
      expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("should not fire when disabled", async () => {
      const { button, onSubmit, user } = setup({ disabled: true });
      expect(button).toBeDisabled();
      await user.click(button);
      await user.keyboard("{Enter}");
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("should not fire when Escape is pressed with no grab in progress", async () => {
      const { button, onSubmit, user } = setup();
      button.focus();
      await user.keyboard("{Escape}");
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  it("should fly the assisted shot and call onSubmit once it lands when motion is on", async () => {
    const { button, container, onSubmit, user } = setup();
    await user.click(button);
    // The shot pulls back, then flies; nothing is sent on the click itself.
    expect(onSubmit).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledOnce();
    });
    await waitFor(() => {
      expect(live(container)).toHaveTextContent("Sent");
    });
  });
});
