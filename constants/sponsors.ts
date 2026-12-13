/**
 * Sponsor slots on the home page.
 *
 * To add a sponsor, add one entry to SPONSORS. Put the logo in
 * public/sponsors/ (a square SVG or PNG, at least 80 x 80) or use a full URL.
 * An entry shows from its start date to its end date, both inclusive, in the
 * visitor's local time. Outside those dates its slot shows the "available"
 * card again, so nothing needs removing when a booking ends.
 *
 * Sponsorship is not open yet: the home page and /sponsor say "coming soon".
 */

export type SponsorTier = "featured" | "standard";

export interface Sponsor {
  name: string;
  /** Path under public/ (for example "/sponsors/acme.svg") or a full URL. */
  logo: string;
  url: string;
  /** One line, about 60 characters. */
  tagline: string;
  tier: SponsorTier;
  /** First day shown, "YYYY-MM-DD". */
  start: string;
  /** Last day shown, "YYYY-MM-DD". */
  end: string;
}

export const SPONSORS: Sponsor[] = [];

/** How many slots the home page shows. The featured slot is the first one. */
export const SPONSOR_SLOT_COUNT = 3;

const pad = (n: number) => `${n}`.padStart(2, "0");

/** Today as "YYYY-MM-DD" in local time. */
export const todayKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const isActive = (sponsor: Sponsor, today: string) =>
  sponsor.start <= today && today <= sponsor.end;

/**
 * The slots in display order: featured sponsors first, then standard, each
 * slot either a live sponsor or null for an open slot.
 */
export const getSponsorSlots = (
  today: string,
  sponsors: Sponsor[] = SPONSORS
): (Sponsor | null)[] => {
  const live = sponsors
    .filter((sponsor) => isActive(sponsor, today))
    .toSorted((a, b) => {
      if (a.tier === b.tier) {
        return a.start.localeCompare(b.start);
      }
      return a.tier === "featured" ? -1 : 1;
    })
    .slice(0, SPONSOR_SLOT_COUNT);
  return Array.from({ length: SPONSOR_SLOT_COUNT }, (_, i) => live[i] ?? null);
};
