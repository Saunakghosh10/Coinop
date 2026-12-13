import { cn } from "@/lib/utils";

/** Brass, the same as --coin. A plain hex so OG images can draw it too. */
const COIN = "#eeb23a";

/**
 * The coin slot: a slit with a brass token half way in. It is the site's
 * signature, used here, on open sponsor slots and on the 404 page.
 */
export const LogoMark = ({
  className,
  ...props
}: React.ComponentProps<"svg">) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={cn("size-4", className)}
    {...props}
  >
    <rect
      x="3"
      y="3"
      width="18"
      height="18"
      rx="5"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <circle cx="12" cy="8.5" r="3.25" fill={COIN} />
    <rect
      x="10.75"
      y="8.5"
      width="2.5"
      height="9"
      rx="1.25"
      fill="currentColor"
    />
  </svg>
);

export const getLogoMarkSVG = (color: string) => `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">
    <rect x="3" y="3" width="18" height="18" rx="5" stroke="${color}" stroke-width="1.5"/>
    <circle cx="12" cy="8.5" r="3.25" fill="${COIN}"/>
    <rect x="10.75" y="8.5" width="2.5" height="9" rx="1.25" fill="${color}"/>
  </svg>
`;
