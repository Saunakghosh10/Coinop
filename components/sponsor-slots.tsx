"use client";

import Link from "next/link";
import * as React from "react";

import { ROUTES } from "@/constants/routes";
import type { Sponsor } from "@/constants/sponsors";
import { getSponsorSlots, SPONSORS, todayKey } from "@/constants/sponsors";
import { cn } from "@/lib/utils";
import { play } from "@/registry/coinop/lib/coinop";

const cardClass =
  "group/slot relative flex min-h-24 items-center gap-4 rounded-2xl border p-5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** A soft tick when a mouse arrives on a slot. Silent when muted. */
const tick = (event: React.PointerEvent) => {
  if (event.pointerType === "mouse") {
    play("reelTick", { pitch: 1.5, volume: 0.45 });
  }
};

/**
 * The coin slot drawn on an open card. On hover an edge-on coin drops into
 * the slit and disappears behind it. With reduced motion the slit lights up
 * instead.
 */
const CoinSlot = () => (
  <span
    aria-hidden="true"
    className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-foreground/25 bg-background"
  >
    <span className="absolute top-1/2 left-1/2 h-3 w-1 -translate-x-1/2 -translate-y-9 rounded-full bg-coin transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/slot:-translate-y-1/2 motion-reduce:hidden" />
    <span className="relative h-4 w-1 rounded-full bg-muted-foreground motion-reduce:group-hover/slot:bg-coin" />
  </span>
);

const OpenSlot = ({ featured }: { featured: boolean }) => (
  <Link
    href={ROUTES.SPONSOR}
    onPointerEnter={tick}
    className={cn(
      cardClass,
      "border-dashed border-foreground/15 bg-transparent hover:border-foreground/35"
    )}
  >
    <CoinSlot />
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="text-sm font-medium">
        {featured ? "Featured spot open" : "Spot open"}
      </span>{" "}
      <span className="text-sm text-muted-foreground text-pretty">
        {featured
          ? "First in the row, right under the hero"
          : "Your logo, name and a line about it"}
      </span>
    </span>
  </Link>
);

export const SponsorCard = ({
  sponsor,
  preview = false,
}: {
  sponsor: Pick<Sponsor, "name" | "logo" | "tagline" | "url">;
  /** Draws the card without a working link, for the sponsor page. */
  preview?: boolean;
}) => {
  const body = (
    <>
      <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-background transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover/slot:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover/slot:translate-y-0">
        {sponsor.logo ? (
          // Sponsor logos come from anywhere, so a plain img avoids having to
          // allow every host in next.config.
          // oxlint-disable-next-line nextjs/no-img-element
          <img
            src={sponsor.logo}
            alt=""
            width={40}
            height={40}
            className="size-full object-contain"
          />
        ) : (
          <span className="text-sm font-semibold text-muted-foreground">
            {sponsor.name.slice(0, 1)}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{sponsor.name}</span>{" "}
        <span className="line-clamp-2 text-sm text-muted-foreground text-pretty">
          {sponsor.tagline}
        </span>
      </span>
    </>
  );

  if (preview) {
    return (
      <div className={cn(cardClass, "bg-card shadow-sm")} aria-hidden="true">
        {body}
      </div>
    );
  }

  return (
    <a
      href={sponsor.url}
      target="_blank"
      rel="sponsored noopener"
      onPointerEnter={tick}
      className={cn(cardClass, "bg-card shadow-sm hover:border-foreground/25")}
    >
      {body}
    </a>
  );
};

/**
 * The sponsor row. The slots are worked out from the build date on the
 * server, then again from the visitor's date after hydration, so a booking
 * that has ended falls back to an open card without a rebuild.
 */
export const SponsorSlots = ({
  buildDay,
  sponsors = SPONSORS,
  className,
}: {
  /** "YYYY-MM-DD" from the server, so the first render matches it. */
  buildDay: string;
  sponsors?: Sponsor[];
  className?: string;
}) => {
  const [today, setToday] = React.useState(buildDay);
  React.useEffect(() => {
    setToday(todayKey());
  }, []);
  const slots = getSponsorSlots(today, sponsors);
  const ids = ["slot-1", "slot-2", "slot-3", "slot-4", "slot-5", "slot-6"];

  return (
    <ul className={cn("grid gap-3 sm:grid-cols-3", className)}>
      {slots.map((sponsor, i) => (
        <li key={sponsor ? `${sponsor.name}-${sponsor.start}` : ids[i]}>
          {sponsor ? (
            <SponsorCard sponsor={sponsor} />
          ) : (
            <OpenSlot featured={i === 0} />
          )}
        </li>
      ))}
    </ul>
  );
};

/** Shown on the home page until sponsorship opens. */
export const SponsorSection = (_props: { buildDay: string }) => (
  <section aria-labelledby="sponsors-heading" className="container-wrapper">
    <div className="container flex items-baseline gap-2 pb-12 text-sm md:pb-16">
      <h2 id="sponsors-heading" className="font-medium">
        Sponsorship
      </h2>
      <span className="text-muted-foreground">Coming soon</span>
    </div>
  </section>
);
