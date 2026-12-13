"use client";

import { LINK } from "@/constants/links";

const linkClass = "font-medium underline underline-offset-4";

export const SiteFooter = () => (
  <footer
    className="group-has-[.section-soft]/body:bg-surface/40 3xl:fixed:bg-transparent group-has-[.docs-nav]/body:pb-20 group-has-[.docs-nav]/body:sm:pb-0 dark:bg-transparent"
    style={{ viewTransitionName: "site-footer" }}
  >
    <div className="container-wrapper px-4 xl:px-6">
      <div className="flex min-h-(--footer-height) items-center justify-between py-4">
        <p className="text-muted-foreground w-full px-1 text-center text-xs leading-loose text-pretty sm:text-sm">
          Built on{" "}
          <a
            href={LINK.STARTERCN}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            startercn
          </a>
          . Sound is synthesised the way{" "}
          <a
            href={LINK.SENSORY_UI}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            sensory-ui
          </a>{" "}
          does it. The idea of a playable input comes from the basketball upload
          in{" "}
          <a
            href={LINK.FORM_BUILDER}
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            form-builder
          </a>
          .
        </p>
      </div>
    </div>
  </footer>
);
