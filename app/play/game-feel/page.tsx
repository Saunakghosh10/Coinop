import Link from "next/link";

import { SoundToggle } from "@/components/demos/demo-frame";
import { BeforeAfterDemo } from "@/components/demos/game-feel-demos";
import { createPageMetadata } from "@/seo/metadata";

export const dynamic = "force-static";

export const metadata = createPageMetadata({
  description:
    "A plain shadcn checkout next to the same form with game feel added.",
  noIndex: true,
  path: "/play/game-feel",
  title: "Play Game feel: before and after",
});

/** The before/after checkout, full screen, for playing and screen recording. */
const GameFeelPlayPage = () => (
  <div className="bg-background flex min-h-svh flex-col">
    <header className="flex items-center justify-between px-6 py-4">
      <p className="text-sm">
        <Link
          href="/docs/game-feel"
          className="text-muted-foreground hover:text-foreground -my-2.5 inline-block py-2.5 underline-offset-4 hover:underline"
        >
          game feel
        </Link>
        <span className="text-muted-foreground"> / </span>
        <span className="font-medium">Before and after</span>
      </p>
      <SoundToggle />
    </header>
    <main
      data-slot="play-stage"
      className="flex flex-1 flex-col items-center justify-center px-6 pb-16"
    >
      <div className="w-full max-w-4xl">
        <BeforeAfterDemo />
      </div>
    </main>
  </div>
);

export default GameFeelPlayPage;
