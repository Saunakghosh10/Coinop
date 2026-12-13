import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SuccessCheck } from "@/registry/game-feel/ui/success-check";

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

describe(SuccessCheck, () => {
  let animateSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    installFakeAudio();
    animateSpy = vi.spyOn(Element.prototype, "animate");
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it("should render an image named Done when show is true", () => {
    render(<SuccessCheck show />);
    const check = screen.getByRole("img", { name: "Done" });
    expect(check).toBeVisible();
    expect(check).not.toHaveClass("invisible");
  });

  it("should use the given label as its accessible name when label is set", () => {
    render(<SuccessCheck show label="Saved" />);
    expect(screen.getByRole("img", { name: "Saved" })).toBeInTheDocument();
  });

  it("should be hidden from the accessibility tree when show is false", () => {
    render(<SuccessCheck show={false} />);
    expect(screen.queryByRole("img")).toBeNull();
    const hidden = screen.getByRole("img", { hidden: true });
    expect(hidden).toHaveAttribute("aria-hidden", "true");
    expect(hidden).toHaveAttribute("aria-label", "Done");
    expect(hidden).toHaveClass("invisible");
  });

  it("should size itself when size is set", () => {
    render(<SuccessCheck show size={40} />);
    const check = screen.getByRole("img", { name: "Done" });
    expect(check).toHaveAttribute("width", "40");
    expect(check).toHaveAttribute("height", "40");
  });

  it("should not play the draw when the first render already shows it", () => {
    render(<SuccessCheck show />);
    expect(animateSpy).not.toHaveBeenCalled();
  });

  it("should draw the ring, the tick and the settle when show turns true", () => {
    const { rerender } = render(<SuccessCheck show={false} />);
    expect(animateSpy).not.toHaveBeenCalled();
    rerender(<SuccessCheck show />);
    expect(animateSpy).toHaveBeenCalledTimes(3);
    const targets = animateSpy.mock.contexts.map((el: unknown) =>
      (el as Element).tagName.toLowerCase()
    );
    expect(targets).toStrictEqual(["circle", "path", "svg"]);
    expect(screen.getByRole("img", { name: "Done" })).not.toHaveClass(
      "invisible"
    );
  });

  it("should not animate when show turns false", () => {
    const { rerender } = render(<SuccessCheck show />);
    rerender(<SuccessCheck show={false} />);
    expect(animateSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("should replay the draw when show turns true a second time", () => {
    const { rerender } = render(<SuccessCheck show={false} />);
    rerender(<SuccessCheck show />);
    rerender(<SuccessCheck show={false} />);
    rerender(<SuccessCheck show />);
    expect(animateSpy).toHaveBeenCalledTimes(6);
  });

  it("should fade in already drawn when reduced motion is on", () => {
    stubReducedMotion();
    const { rerender } = render(<SuccessCheck show={false} />);
    rerender(<SuccessCheck show />);
    expect(animateSpy).toHaveBeenCalledOnce();
    expect(animateSpy.mock.contexts[0]).toBeInstanceOf(SVGSVGElement);
    expect(animateSpy.mock.calls[0][0]).toStrictEqual([
      { opacity: 0 },
      { opacity: 1 },
    ]);
    const check = screen.getByRole("img", { name: "Done" });
    expect(check).not.toHaveClass("invisible");
    // Drawn: no dash offset is left on the ring or the tick.
    for (const part of check.querySelectorAll("circle, path")) {
      expect(part.getAttribute("stroke-dashoffset")).toBeNull();
    }
  });

  it("should still draw when sound is null", () => {
    const { rerender } = render(<SuccessCheck show={false} sound={null} />);
    rerender(<SuccessCheck show sound={null} />);
    expect(animateSpy).toHaveBeenCalledTimes(3);
  });
});
