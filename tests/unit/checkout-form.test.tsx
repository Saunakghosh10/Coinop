import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CheckoutForm } from "@/registry/game-feel/blocks/checkout-form";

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

const seats = () => screen.getByRole("group", { name: "Seats" });
const seatCount = () => seats().querySelector("[aria-live]")?.textContent ?? "";
const add = () => screen.getByRole("button", { name: "Add a seat" });
const remove = () => screen.getByRole("button", { name: "Remove a seat" });
const email = () => screen.getByRole("textbox", { name: "Billing email" });
const payButton = () => screen.getByRole("button", { name: /^Pay / });

interface Order {
  email: string;
  seats: number;
}

describe(CheckoutForm, () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("should name every control when rendered", () => {
    render(<CheckoutForm onPay={vi.fn<(o: Order) => Promise<unknown>>()} />);
    expect(email()).toBeInTheDocument();
    expect(seats()).toBeInTheDocument();
    expect(add()).toBeInTheDocument();
    expect(remove()).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pay $36.00" })
    ).toBeInTheDocument();
  });

  it("should start at 3 seats and add one when Add a seat is clicked", async () => {
    render(<CheckoutForm />);
    expect(seatCount()).toBe("3");
    await user.click(add());
    expect(seatCount()).toBe("4");
    expect(
      screen.getByRole("button", { name: "Pay $48.00" })
    ).toBeInTheDocument();
  });

  it("should step seats with Enter and Space when a stepper button is focused", async () => {
    render(<CheckoutForm />);
    add().focus();
    await user.keyboard("{Enter}");
    expect(seatCount()).toBe("4");
    await user.keyboard(" ");
    expect(seatCount()).toBe("5");
    remove().focus();
    await user.keyboard("{Enter}");
    expect(seatCount()).toBe("4");
  });

  it("should stop at 1 seat and disable Remove when the minimum is reached", async () => {
    render(<CheckoutForm />);
    await user.click(remove());
    await user.click(remove());
    expect(seatCount()).toBe("1");
    expect(remove()).toBeDisabled();
    await user.click(remove());
    expect(seatCount()).toBe("1");
    expect(
      screen.getByRole("button", { name: "Pay $12.00" })
    ).toBeInTheDocument();
  });

  it("should stop at 50 seats and disable Add when the maximum is reached", async () => {
    render(<CheckoutForm />);
    for (let i = 0; i < 47; i += 1) {
      await user.click(add());
    }
    expect(seatCount()).toBe("50");
    expect(add()).toBeDisabled();
    await user.click(add());
    expect(seatCount()).toBe("50");
    expect(
      screen.getByRole("button", { name: "Pay $600.00" })
    ).toBeInTheDocument();
  });

  it("should show a written error and not pay when the email is invalid", async () => {
    const onPay = vi.fn<(o: Order) => Promise<unknown>>(() =>
      Promise.resolve()
    );
    render(<CheckoutForm onPay={onPay} />);
    await user.type(email(), "not-an-email");
    await user.click(payButton());
    expect(onPay).not.toHaveBeenCalled();
    expect(email()).toHaveAttribute("aria-invalid", "true");
    expect(email()).toHaveAccessibleDescription(
      "Enter an email address like name@company.com."
    );
  });

  it("should show the error when the email is empty", async () => {
    const onPay = vi.fn<(o: Order) => Promise<unknown>>(() =>
      Promise.resolve()
    );
    render(<CheckoutForm onPay={onPay} />);
    await user.click(payButton());
    expect(onPay).not.toHaveBeenCalled();
    expect(email()).toHaveAttribute("aria-invalid", "true");
  });

  it("should clear the error when the email is edited", async () => {
    render(<CheckoutForm onPay={vi.fn<(o: Order) => Promise<unknown>>()} />);
    await user.click(payButton());
    expect(screen.getByText(/Enter an email address/)).toBeInTheDocument();
    await user.type(email(), "a");
    expect(
      screen.queryByText(/Enter an email address/)
    ).not.toBeInTheDocument();
    expect(email()).not.toHaveAttribute("aria-invalid");
  });

  it("should pay with the trimmed email and seat count when the email is valid", async () => {
    const onPay = vi.fn<(o: Order) => Promise<unknown>>(() =>
      Promise.resolve()
    );
    render(<CheckoutForm onPay={onPay} />);
    await user.type(email(), "  ana@example.com ");
    await user.click(add());
    await user.click(payButton());
    expect(onPay).toHaveBeenCalledExactlyOnceWith({
      email: "ana@example.com",
      seats: 4,
    });
  });

  it("should pay when Enter is pressed in the email field", async () => {
    const onPay = vi.fn<(o: Order) => Promise<unknown>>(() =>
      Promise.resolve()
    );
    render(<CheckoutForm onPay={onPay} />);
    await user.type(email(), "ana@example.com{Enter}");
    expect(onPay).toHaveBeenCalledWith({ email: "ana@example.com", seats: 3 });
  });

  it("should show pending then Paid when the payment resolves", async () => {
    const { promise, resolve } = Promise.withResolvers<null>();
    render(<CheckoutForm onPay={() => promise} />);
    await user.type(email(), "ana@example.com");
    const button = payButton();
    await user.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-phase", "pending");
    await act(async () => {
      resolve(null);
      await promise;
    });
    expect(button).toHaveAttribute("data-phase", "success");
    expect(screen.getByRole("status")).toHaveTextContent("Done");
  });

  it("should not pay twice when Pay is clicked while pending", async () => {
    const { promise } = Promise.withResolvers<null>();
    const onPay = vi.fn<(o: Order) => Promise<unknown>>(() => promise);
    render(<CheckoutForm onPay={onPay} />);
    await user.type(email(), "ana@example.com");
    const button = payButton();
    await user.click(button);
    await user.click(button);
    expect(onPay).toHaveBeenCalledOnce();
  });

  it("should show the error phase when the payment rejects", async () => {
    const { promise, reject } = Promise.withResolvers<null>();
    render(<CheckoutForm onPay={() => promise} />);
    await user.type(email(), "ana@example.com");
    const button = payButton();
    await user.click(button);
    await act(async () => {
      reject(new Error("card declined"));
      await promise.catch(() => {});
    });
    expect(button).toHaveAttribute("data-phase", "error");
  });

  it("should show the final total at once when reduced motion is on", async () => {
    reduceMotion();
    const { container } = render(<CheckoutForm />);
    await user.click(add());
    const visible = [...container.querySelectorAll("[aria-hidden='true']")].map(
      (node) => node.textContent
    );
    expect(visible).toContain("$48.00");
    expect(seatCount()).toBe("4");
  });

  it("should roll the total to its final value when motion is allowed", async () => {
    const { container } = render(<CheckoutForm />);
    await user.click(add());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600);
    });
    const visible = [...container.querySelectorAll("[aria-hidden='true']")].map(
      (node) => node.textContent
    );
    expect(visible).toContain("$48.00");
  });
});
