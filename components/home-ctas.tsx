import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";

export const HomeCtas = ({ className }: { className?: string }) => (
  <div className={cn("flex flex-wrap items-center gap-3", className)}>
    <Button asChild sound="click" className="h-10 px-4">
      <Link href={ROUTES.DOCS_COMPONENTS} transitionTypes={["nav-forward"]}>
        Browse the inputs
      </Link>
    </Button>
    <Button asChild sound="click" variant="outline" className="h-10 px-4">
      <Link href={ROUTES.DOCS_INSTALLATION} transitionTypes={["nav-forward"]}>
        Install guide
      </Link>
    </Button>
  </div>
);
