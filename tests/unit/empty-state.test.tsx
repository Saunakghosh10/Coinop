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

import { EmptyState } from "@/registry/game-feel/blocks/empty-state";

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

const create = () => screen.getByRole("button", { name: "Create project" });

/** Coin drop (320ms) plus the 700ms payout pause, with headroom. */
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(1200);
  });

describe(EmptyState, () => {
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

  it("should show the empty message and a named Create project button when rendered", () => {
    render(<EmptyState onCreate={() => Promise.resolve("Alpha")} />);
    expect(
      screen.getByRole("heading", { name: "No projects yet" })
    ).toBeInTheDocument();
    expect(create()).toBeInTheDocument();
  });

  it("should replace the empty state with the new project after the payout when Create is clicked", async () => {
    const onCreate = vi.fn<() => Promise<string>>(() =>
      Promise.resolve("Alpha")
    );
    render(<EmptyState onCreate={onCreate} />);
    await user.click(create());
    expect(onCreate).toHaveBeenCalledOnce();
    // The row waits for the payout before it replaces the empty state.
    expect(
      screen.getByRole("heading", { name: "No projects yet" })
    ).toBeInTheDocument();
    await settle();
    expect(
      screen.getByRole("heading", { name: "Projects" })
    ).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create project" })
    ).not.toBeInTheDocument();
  });

  it("should create a project when Enter is pressed on the focused button", async () => {
    const onCreate = vi.fn<() => Promise<string>>(() =>
      Promise.resolve("Beta")
    );
    render(<EmptyState onCreate={onCreate} />);
    await user.tab();
    expect(create()).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onCreate).toHaveBeenCalledOnce();
    await settle();
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });

  it("should create a project when Space is pressed on the focused button", async () => {
    const onCreate = vi.fn<() => Promise<string>>(() =>
      Promise.resolve("Gamma")
    );
    render(<EmptyState onCreate={onCreate} />);
    create().focus();
    await user.keyboard(" ");
    expect(onCreate).toHaveBeenCalledOnce();
    await settle();
    expect(screen.getByText("Gamma")).toBeInTheDocument();
  });

  it("should wait for a slow create before showing the project", async () => {
    const { promise, resolve } = Promise.withResolvers<string>();
    render(<EmptyState onCreate={() => promise} />);
    const button = create();
    await user.click(button);
    await settle();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(
      screen.getByRole("heading", { name: "No projects yet" })
    ).toBeInTheDocument();
    await act(async () => {
      resolve("Delta");
      await promise;
    });
    await settle();
    expect(screen.getByText("Delta")).toBeInTheDocument();
  });

  it("should not create twice when the button is pressed again while busy", async () => {
    const { promise } = Promise.withResolvers<string>();
    const onCreate = vi.fn<() => Promise<string>>(() => promise);
    render(<EmptyState onCreate={onCreate} />);
    await user.click(create());
    await user.click(create());
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it("should keep the empty state when create fails", async () => {
    const { promise, reject } = Promise.withResolvers<string>();
    render(<EmptyState onCreate={() => promise} />);
    await user.click(create());
    await act(async () => {
      reject(new Error("offline"));
      await promise.catch(() => {});
    });
    await settle();
    expect(
      screen.getByRole("heading", { name: "No projects yet" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Projects" })
    ).not.toBeInTheDocument();
  });

  it("should still show the new project when reduced motion is on", async () => {
    reduceMotion();
    render(<EmptyState onCreate={() => Promise.resolve("Epsilon")} />);
    await user.click(create());
    await settle();
    expect(screen.getByText("Epsilon")).toBeInTheDocument();
  });
});
