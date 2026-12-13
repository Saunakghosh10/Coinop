import { CommandBox } from "@/components/command-box";
import { ArcadeForm } from "@/components/demos/arcade-form";
import { HomeCtas } from "@/components/home-ctas";
import { InputList } from "@/components/input-list";
import { PageTransition } from "@/components/page-transition";
import { SponsorSection } from "@/components/sponsor-slots";
import { ROUTES } from "@/constants/routes";
import { todayKey } from "@/constants/sponsors";
import { BreadcrumbJsonLd } from "@/seo/json-ld";

export const dynamic = "force-static";
export const revalidate = false;

export default function IndexPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Home", path: ROUTES.HOME }]} />
      <PageTransition>
        <section className="container-wrapper relative">
          <div className="container grid grid-cols-[minmax(0,1fr)] items-start gap-12 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,468px)] lg:gap-16">
            {/* Pinned to the top and sticky, so the copy stays beside the
                form instead of floating in the middle of its height. */}
            <div className="flex flex-col items-start gap-4 lg:sticky lg:top-[calc(var(--header-height)+3rem)] lg:pt-12">
              <h1 className="font-display max-w-xl text-[40px] leading-[1.04] font-medium tracking-[-0.03em] text-balance sm:text-6xl sm:leading-[1.04] lg:text-[64px]">
                Form inputs you can play
              </h1>

              <p className="text-muted-foreground max-w-xl text-lg text-pretty">
                Fire the form from a slingshot, spin a code onto slot reels and
                pick a plan with a claw. Under each game is a real form control,
                so keyboards, screen readers and autofill still work.
              </p>

              <CommandBox className="mt-4 w-full max-w-xl" />

              <HomeCtas className="mt-4" />

              {/* Beside the form on desktop. On phones the list follows the
                  form, so the playable input stays in the first screen. */}
              <InputList
                headingId="inputs-heading"
                className="mt-12 hidden w-full max-w-xl lg:flex"
              />
            </div>

            <div className="flex justify-center lg:justify-end">
              <ArcadeForm />
            </div>

            <InputList
              headingId="inputs-heading-mobile"
              className="lg:hidden"
            />
          </div>
        </section>

        <SponsorSection buildDay={todayKey()} />
      </PageTransition>
    </>
  );
}
