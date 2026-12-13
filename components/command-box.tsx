"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import { useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { getIconForPackageManager } from "@/components/icons";
import { RegistryAddButton } from "@/components/registry-add-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { registryItemUrl, SITE } from "@/constants/site";
import type { PackageManager } from "@/hooks/use-package-manager";
import { usePackageManager } from "@/hooks/use-package-manager";
import { cn } from "@/lib/utils";
import registry from "@/registry.json";

const pmCommands = {
  bun: "bunx --bun",
  npm: "npx",
  pnpm: "pnpm dlx",
  yarn: "yarn",
};

const registryItemNames = registry.items
  .map((item) => item.name)
  .toSorted((a, b) =>
    a.localeCompare(b, "en", {
      sensitivity: "base",
    })
  );

export const CommandBox = ({ className }: { className?: string }) => {
  const [packageManager, setPackageManager] = usePackageManager();

  const [item, setItem] = useState(
    registryItemNames.includes("slot-otp") ? "slot-otp" : registryItemNames[0]
  );

  return (
    <div
      className={cn(
        "bg-code text-code-foreground relative overflow-hidden rounded-lg text-sm",
        className
      )}
    >
      <Tabs
        className="gap-0"
        onValueChange={(value: string) => {
          setPackageManager(value as PackageManager);
        }}
        value={packageManager}
      >
        <div className="border-border/50 flex items-center gap-2 border-b px-3 py-1">
          <TabsList className="rounded-none bg-transparent p-0 [&_svg]:me-2 [&_svg]:size-4 [&_svg]:text-muted-foreground">
            {getIconForPackageManager(packageManager)}

            {Object.entries(pmCommands).map(([key]) => (
              <TabsTrigger
                key={key}
                className="data-[state=active]:border-input h-7 border border-transparent pt-0.5 data-[state=active]:shadow-none"
                sound="tabSwitch"
                value={key}
              >
                {key}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <pre className="-translate-y-px px-4 py-3.5">
          <code
            data-language="bash"
            className="text-left block font-mono text-sm leading-6 text-muted-foreground"
          >
            {Object.entries(pmCommands).map(([key, command]) => (
              <TabsContent key={key} value={key} asChild>
                <span className="block">
                  <span className="select-none">$ </span>
                  {command} shadcn add{" "}
                  <span className="select-none" aria-hidden="true">
                    \
                  </span>
                </span>
              </TabsContent>
            ))}

            <span>{SITE.REGISTRY}/</span>

            {/* The input to install. A plain select, so what is shown is
                exactly what the copy button copies. On phones it starts its
                own line. */}
            <span className="inline-flex items-center whitespace-nowrap max-sm:flex">
              <span className="relative inline-flex items-center">
                <select
                  aria-label="Input to install"
                  value={item}
                  onChange={(event) => setItem(event.target.value)}
                  className="text-foreground -my-2 cursor-pointer appearance-none rounded-sm bg-transparent py-2 pr-4 font-mono text-sm underline decoration-dotted decoration-from-font underline-offset-4 outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {registryItemNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronsUpDownIcon
                  aria-hidden="true"
                  className="text-muted-foreground pointer-events-none absolute right-0 size-3.5"
                />
              </span>
              <span>.json</span>
            </span>
          </code>
        </pre>
      </Tabs>

      <RegistryAddButton
        registry={{
          name: SITE.REGISTRY_NAMESPACE,
          url: `${SITE.REGISTRY}/{name}.json`,
        }}
        className="absolute top-2 right-10 z-10 w-7 h-7 sm:w-auto gap-1.5 border-none px-2 text-muted-foreground hover:text-foreground focus-visible:text-foreground [&_svg:not([class*='size-'])]:size-4 sm:[&_svg:not([class*='size-'])]:size-3.5"
        variant="ghost"
        size="sm"
      />

      <CopyButton
        className="absolute top-2 right-2 z-10 size-7 opacity-70 hover:opacity-100 focus-visible:opacity-100"
        value={() =>
          `${pmCommands[packageManager]} shadcn@latest add ${registryItemUrl(item)}`
        }
        event="copy_npm_command"
      />
    </div>
  );
};
