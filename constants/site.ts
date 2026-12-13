export const FALLBACK_SITE_ORIGIN = "http://localhost:3000" as const;

const getBaseUrl = () => {
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:3000";
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }

  return process.env.SITE_URL ?? FALLBACK_SITE_ORIGIN;
};

const baseUrl = getBaseUrl();

export const SITE = {
  AUTHOR: {
    NAME: "Saunak Ghosh",
  },
  DESCRIPTION: {
    LONG: "Form inputs that play like arcade machines: a slingshot submit button, a slot machine code input and a claw machine select. Installed with the shadcn CLI.",
    SHORT: "Form inputs that play like arcade machines",
  },
  KEYWORDS: [
    "shadcn",
    "shadcn registry",
    "playful inputs",
    "otp input",
    "submit button",
    "select",
    "web audio",
    "npx shadcn add",
  ] as const,
  NAME: "coinop",
  OG_IMAGE: `${baseUrl}/og`,
  /** Folder that holds the built registry items. */
  REGISTRY: `${baseUrl}/r`,
  /** Namespace for `shadcn registry add`. */
  REGISTRY_NAMESPACE: "@coinop",
  URL: baseUrl,
};

/** Install address of one registry item, for `shadcn add`. */
export const registryItemUrl = (name: string) =>
  `${SITE.REGISTRY}/${name}.json`;

export const META_THEME_COLORS = {
  dark: "#09090b",
  light: "#ffffff",
};

export const UTM_PARAMS = {
  utm_source: new URL(baseUrl).hostname,
};
