import Link from "next/link";

import { cn } from "@/lib/utils";

const INPUTS = [
  {
    href: "/docs/coinop/components/slingshot-submit",
    line: "A submit button you aim and fire",
    name: "Slingshot Submit",
  },
  {
    href: "/docs/coinop/components/slot-otp",
    line: "A one-time code on slot machine reels",
    name: "Slot OTP",
  },
  {
    href: "/docs/coinop/components/claw-select",
    line: "A select where a claw grabs your pick",
    name: "Claw Select",
  },
  {
    href: "/docs/coinop/components/plunger-range",
    line: "A number you set with a pinball plunger",
    name: "Plunger Range",
  },
  {
    href: "/docs/coinop/components/scratch-password",
    line: "A password field you scratch to peek at",
    name: "Scratch Password",
  },
  {
    href: "/docs/coinop/components/safe-dial",
    line: "A PIN you enter on a safe's combination dial",
    name: "Safe Dial",
  },
];

/** The inputs, as a plain list on the home page. */
export const InputList = ({
  className,
  headingId,
}: {
  className?: string;
  headingId: string;
}) => (
  <section
    aria-labelledby={headingId}
    className={cn("flex flex-col", className)}
  >
    <h2 id={headingId} className="pb-3 text-sm font-medium">
      The inputs
    </h2>
    <ul className="border-t">
      {INPUTS.map((input) => (
        <li key={input.href} className="border-b">
          <Link
            href={input.href}
            className="group/row flex min-h-14 flex-col justify-center gap-0.5 rounded-sm py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span className="font-medium">{input.name}</span>
            <span className="text-muted-foreground group-hover/row:text-foreground text-sm sm:text-right">
              {input.line}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);
