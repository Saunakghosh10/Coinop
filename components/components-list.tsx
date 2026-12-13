import Link from "next/link";

import { ComponentPreviewVideo } from "@/components/component-preview-video";
import { ROUTES } from "@/constants/routes";
import { isComponentsFolder } from "@/lib/docs";
import type { PageTreeFolder, PageTreePage } from "@/lib/page-tree";
import { getAllPagesFromFolder, getPagesFromFolder } from "@/lib/page-tree";
import { source } from "@/lib/source";

const getFolder = (name: string): PageTreeFolder | undefined => {
  for (const node of source.pageTree.children) {
    if (node.type === "folder" && node.name === name) {
      return node;
    }
  }
};

const describe = (url: string) =>
  source.getPages().find((page) => page.url === url)?.data.description;

const slugOf = (url: string) => url.split("/").at(-1) ?? "";

const ComponentGrid = ({ pages }: { pages: PageTreePage[] }) => (
  <ul className="not-prose flex flex-col gap-4">
    {pages.map((component) => (
      <li key={component.$id}>
        <Link
          className="group/item flex flex-col gap-4 rounded-2xl border bg-card p-3 shadow-sm outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:flex-row sm:items-center"
          href={component.url}
          transitionTypes={["nav-forward"]}
        >
          <span className="block shrink-0 overflow-hidden rounded-lg border bg-white sm:w-80">
            <ComponentPreviewVideo name={slugOf(component.url)} />
          </span>
          <span className="flex flex-col gap-1 px-1 pb-1 sm:pb-0">
            <span className="text-base font-medium text-foreground">
              {component.name}
            </span>
            <span className="text-sm text-muted-foreground text-pretty">
              {describe(component.url)}
            </span>
          </span>
        </Link>
      </li>
    ))}
  </ul>
);

export const ComponentsList = ({
  folderName = "Components",
}: {
  folderName?: string;
}) => {
  const folder = getFolder(folderName);
  if (!folder) {
    return null;
  }

  if (!isComponentsFolder(folder)) {
    const pages = getPagesFromFolder(folder);
    if (pages.length === 0) {
      return null;
    }
    return <ComponentGrid pages={pages} />;
  }

  const pages = getAllPagesFromFolder(folder).filter(
    (page) => page.url !== ROUTES.DOCS_COMPONENTS
  );
  if (pages.length === 0) {
    return null;
  }

  return <ComponentGrid pages={pages} />;
};
