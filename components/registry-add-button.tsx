"use client";

import { PlusIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { CodeBlockCommand } from "@/components/code-block-command";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { trackEvent } from "@/lib/events";
import { cn } from "@/lib/utils";

const title = "Add Registry";

const Description = ({ registryName }: { registryName: string }) => (
  <>
    Run this once to add the{" "}
    <code className="font-mono text-foreground">{registryName}</code> registry
    to your project. Then install any input with{" "}
    <code className="font-mono text-foreground">
      shadcn add {registryName}/slot-otp
    </code>
    .
  </>
);

export const RegistryAddButton = ({
  children,
  className,
  registry,
  size = "sm",
  variant = "ghost",
  onClick,
  ...props
}: {
  /** Namespace (starting with @) and item URL template containing {name}. */
  registry: { name: string; url: string };
} & Omit<React.ComponentProps<typeof Button>, "children"> & {
    children?: React.ReactNode;
  }) => {
  const [isOpen, setIsOpen] = useState(false);
  const isMobile = useIsMobile();

  const registryName = registry.name;
  const registrySpec = `${registry.name}=${registry.url}`;

  const commands = useMemo(
    () => ({
      bun: `bunx --bun shadcn@latest registry add ${registrySpec}`,
      npm: `npx shadcn@latest registry add ${registrySpec}`,
      pnpm: `pnpm dlx shadcn@latest registry add ${registrySpec}`,
      yarn: `yarn shadcn@latest registry add ${registrySpec}`,
    }),
    [registrySpec]
  );

  const handleTriggerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    trackEvent({
      name: "click_registry_add_button",
      properties: {
        registry: registryName,
      },
    });
    onClick?.(e);
  };

  const trigger = (
    <Button
      size={size}
      variant={variant}
      className={cn(className)}
      aria-label={children ? undefined : "Add registry"}
      onClick={handleTriggerClick}
      {...props}
    >
      {children ?? (
        <>
          <PlusIcon />
          <span className="hidden sm:inline">Add</span>
        </>
      )}
    </Button>
  );

  return (
    <>
      {isMobile ? (
        <Drawer open={isOpen} onOpenChange={setIsOpen} sounds>
          <DrawerTrigger asChild>{trigger}</DrawerTrigger>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{title}</DrawerTitle>
              <DrawerDescription>
                <Description registryName={registryName} />
              </DrawerDescription>
            </DrawerHeader>
            <div className="px-4">
              <CodeBlockCommand
                __bun__={commands.bun}
                __npm__={commands.npm}
                __pnpm__={commands.pnpm}
                __yarn__={commands.yarn}
                copyEvent="copy_registry_command"
              />
            </div>
            <DrawerFooter>
              <DrawerClose asChild>
                <Button size="sm">Done</Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={isOpen} onOpenChange={setIsOpen} sounds>
          <DialogTrigger asChild>{trigger}</DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription className="text-balance">
                <Description registryName={registryName} />
              </DialogDescription>
            </DialogHeader>
            <CodeBlockCommand
              __bun__={commands.bun}
              __npm__={commands.npm}
              __pnpm__={commands.pnpm}
              __yarn__={commands.yarn}
              copyEvent="copy_registry_command"
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button size="sm">Done</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
};
