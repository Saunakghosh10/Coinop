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

import {
  getSoundPack,
  isMuted,
  setMuted,
  setSoundPack,
} from "@/registry/coinop/lib/coinop";
import { SettingsToggles } from "@/registry/game-feel/blocks/settings-toggles";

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

const sw = (name: string) => screen.getByRole("switch", { name });
const pack = () => screen.getByRole("combobox", { name: "Sound pack" });
const saved = () => screen.getByRole("status");

describe(SettingsToggles, () => {
  let user: ReturnType<typeof userEvent.setup>;

  // jsdom has no Web Animations getter; the toggle cancels its coins' animations.
  beforeAll(() => {
    Element.prototype.getAnimations ??= () => [];
  });

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  });

  afterEach(() => {
    // Mute and pack are page-wide Coin-Op state; reset them between tests.
    setMuted(false);
    setSoundPack("arcade");
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("should name the card and every control when rendered", () => {
    render(<SettingsToggles />);
    expect(
      screen.getByRole("region", { name: "Notifications" })
    ).toBeInTheDocument();
    expect(sw("Weekly digest")).toBeInTheDocument();
    expect(sw("Mentions")).toBeInTheDocument();
    expect(sw("Game sound")).toBeInTheDocument();
    expect(pack()).toBeInTheDocument();
  });

  it("should start with digest on, mentions off and sound on", () => {
    render(<SettingsToggles />);
    expect(sw("Weekly digest")).toHaveAttribute("aria-checked", "true");
    expect(sw("Mentions")).toHaveAttribute("aria-checked", "false");
    expect(sw("Game sound")).toHaveAttribute("aria-checked", "true");
    expect(saved()).toHaveTextContent("");
  });

  it("should flip a switch and show Saved when it is clicked", async () => {
    render(<SettingsToggles />);
    await user.click(sw("Mentions"));
    expect(sw("Mentions")).toHaveAttribute("aria-checked", "true");
    expect(saved()).toHaveTextContent("Saved");
    await user.click(sw("Mentions"));
    expect(sw("Mentions")).toHaveAttribute("aria-checked", "false");
  });

  it("should toggle a switch when Space or Enter is pressed on it", async () => {
    render(<SettingsToggles />);
    sw("Weekly digest").focus();
    await user.keyboard(" ");
    expect(sw("Weekly digest")).toHaveAttribute("aria-checked", "false");
    await user.keyboard("{Enter}");
    expect(sw("Weekly digest")).toHaveAttribute("aria-checked", "true");
  });

  it("should toggle a switch when its label is clicked", async () => {
    render(<SettingsToggles />);
    await user.click(screen.getByText("Mentions"));
    expect(sw("Mentions")).toHaveAttribute("aria-checked", "true");
  });

  it("should change only its own row when one switch is flipped", async () => {
    render(<SettingsToggles />);
    await user.click(sw("Weekly digest"));
    expect(sw("Weekly digest")).toHaveAttribute("aria-checked", "false");
    expect(sw("Mentions")).toHaveAttribute("aria-checked", "false");
    expect(sw("Game sound")).toHaveAttribute("aria-checked", "true");
  });

  it("should mute every Coin-Op input and disable the pack picker when Game sound is turned off", async () => {
    render(<SettingsToggles />);
    await user.click(sw("Game sound"));
    expect(sw("Game sound")).toHaveAttribute("aria-checked", "false");
    expect(isMuted()).toBeTruthy();
    expect(pack()).toBeDisabled();
    expect(saved()).toHaveTextContent("Saved");
    await user.click(sw("Game sound"));
    expect(isMuted()).toBeFalsy();
    expect(pack()).toBeEnabled();
  });

  it("should reflect a mute when it is set elsewhere on the page", () => {
    render(<SettingsToggles />);
    act(() => setMuted(true));
    expect(sw("Game sound")).toHaveAttribute("aria-checked", "false");
    expect(pack()).toBeDisabled();
  });

  it("should switch the page-wide sound pack when a pack is picked", async () => {
    render(<SettingsToggles />);
    expect(pack()).toHaveValue("arcade");
    await user.selectOptions(pack(), "Retro");
    expect(pack()).toHaveValue("retro");
    expect(getSoundPack()).toBe("retro");
    expect(saved()).toHaveTextContent("Saved");
  });

  it("should not change the pack when the picker is disabled by mute", async () => {
    render(<SettingsToggles />);
    await user.click(sw("Game sound"));
    await user.selectOptions(pack(), "Glass").catch(() => {});
    expect(getSoundPack()).toBe("arcade");
  });

  it("should land the final switch state when reduced motion is on", async () => {
    reduceMotion();
    render(<SettingsToggles />);
    await user.click(sw("Mentions"));
    vi.advanceTimersByTime(1000);
    expect(sw("Mentions")).toHaveAttribute("aria-checked", "true");
    expect(saved()).toHaveTextContent("Saved");
  });
});
