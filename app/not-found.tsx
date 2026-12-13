import Link from "next/link";

import { LogoMark } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { SITE } from "@/constants/site";

/** A coin slot taped over, the site's signature, out of order. */
const OutOfOrder = () => (
  <svg
    viewBox="0 0 120 120"
    aria-hidden="true"
    className="text-foreground size-28"
    fill="none"
  >
    <rect
      x="14"
      y="14"
      width="92"
      height="92"
      rx="22"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="2"
    />
    <rect
      x="53"
      y="34"
      width="14"
      height="52"
      rx="7"
      fill="currentColor"
      fillOpacity="0.75"
    />
    <circle cx="60" cy="30" r="13" className="fill-coin" />
    <g transform="rotate(-8 60 66)">
      <rect
        x="18"
        y="56"
        width="84"
        height="22"
        rx="3"
        className="fill-card"
        stroke="currentColor"
        strokeOpacity="0.25"
      />
      <text
        x="60"
        y="71"
        textAnchor="middle"
        className="fill-foreground font-sans text-[11px] font-medium"
      >
        Out of order
      </text>
    </g>
  </svg>
);

export default function NotFound() {
  return (
    <div className="bg-background relative flex min-h-svh flex-col">
      {/* A plain top bar: the full site header here breaks hydration of the
          header on every page in development. */}
      <header className="flex h-(--header-height) items-center px-6">
        <Link
          href={ROUTES.HOME}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LogoMark className="size-5" />
          {SITE.NAME}
        </Link>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
        <OutOfOrder />
        <div className="flex flex-col items-center gap-3">
          <h1 className="font-display text-4xl font-medium tracking-[-0.02em]">
            Out of order
          </h1>
          <p className="text-muted-foreground max-w-sm text-pretty">
            There is no page at this address. The inputs still work.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Button asChild className="h-10 px-4">
            <Link href={ROUTES.HOME}>Back to the inputs</Link>
          </Button>
          <Link
            href={ROUTES.DOCS_COINOP}
            className="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline"
          >
            Read the docs
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
