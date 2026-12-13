import { PageTransition } from "@/components/page-transition";
import { ROUTES } from "@/constants/routes";
import { BreadcrumbJsonLd } from "@/seo/json-ld";
import { createPageMetadata } from "@/seo/metadata";

export const dynamic = "force-static";
export const revalidate = false;

export const metadata = createPageMetadata({
  description: "Sponsorship for coinop is coming soon.",
  path: ROUTES.SPONSOR,
  title: "Sponsor",
});

const SponsorPage = () => (
  <>
    <BreadcrumbJsonLd
      items={[
        { name: "Home", path: ROUTES.HOME },
        { name: "Sponsor", path: ROUTES.SPONSOR },
      ]}
    />
    <PageTransition>
      <div className="container-wrapper">
        <div className="container flex max-w-3xl flex-col gap-4 py-12 md:py-16">
          <h1 className="font-display text-[40px] leading-[1.06] font-medium tracking-[-0.03em] text-balance sm:text-5xl">
            Sponsorship: coming soon
          </h1>
          <p className="text-lg text-muted-foreground text-pretty">
            coinop is free and MIT licensed. Sponsor slots on the home page are
            not open yet. This page will say how to book one when they are.
          </p>
        </div>
      </div>
    </PageTransition>
  </>
);

export default SponsorPage;
