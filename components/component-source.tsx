import { CodeCollapsibleWrapper } from "@/components/code-collapsible-wrapper";
import { CopyButton } from "@/components/copy-button";
import { DeferredCode } from "@/components/deferred-code";
import { getIconForLanguageExtension } from "@/components/icons";
import {
  CODE_HEAD_LINES,
  getComponentCode,
  getFullCodeUrl,
} from "@/lib/component-code";
import { formatCode } from "@/lib/format-code";
import { highlightCode } from "@/lib/highlight-code";
import { readOptionalFromRoot } from "@/lib/registry";
import { cn } from "@/lib/utils";

const ComponentCode = ({
  code,
  highlightedCode,
  fullSrc,
  language,
  title,
}: {
  code: string;
  highlightedCode: string;
  fullSrc?: string;
  language: string;
  title: string | undefined;
}) => (
  <figure data-rehype-pretty-code-figure="" className="[&>pre]:max-h-96">
    {title ? (
      <figcaption
        className="text-code-foreground flex items-center gap-2 [&_svg]:size-4 [&_svg]:opacity-70"
        data-language={language}
        data-rehype-pretty-code-title=""
      >
        {getIconForLanguageExtension(language)}
        {title}
      </figcaption>
    ) : null}
    <CopyButton event="copy_primitive_code" value={code} />
    {fullSrc ? (
      <DeferredCode head={highlightedCode} src={fullSrc} />
    ) : (
      <div dangerouslySetInnerHTML={{ __html: highlightedCode }} />
    )}
  </figure>
);

export const ComponentSource = async ({
  name,
  src,
  title,
  collapsible = true,
  className,
  language,
}: {
  name?: string;
  src?: string;
  title?: string;
  collapsible?: boolean;
  className?: string;
  language?: string;
}) => {
  let code: string | null = null;

  if (name) {
    code = await getComponentCode(name);
  }

  if (src) {
    const raw = await readOptionalFromRoot(src);
    code = raw ? await formatCode(raw) : null;
  }

  if (!code) {
    return null;
  }

  const lang = language ?? title?.split(".").pop() ?? "tsx";
  const lines = code.split("\n");
  // Long registry files: send only the lines the collapsed box shows.
  const fullSrc =
    collapsible && name && !src && lines.length > CODE_HEAD_LINES
      ? getFullCodeUrl(name)
      : undefined;
  const highlightedCode = await highlightCode(
    fullSrc ? lines.slice(0, CODE_HEAD_LINES).join("\n") : code,
    lang
  );

  if (!collapsible) {
    return (
      <div className={cn("relative", className)}>
        <ComponentCode
          code={code}
          highlightedCode={highlightedCode}
          language={lang}
          title={title}
        />
      </div>
    );
  }

  return (
    <CodeCollapsibleWrapper
      className={className}
      navTriggerClassName={cn(!title && "top-3")}
    >
      <ComponentCode
        code={code}
        fullSrc={fullSrc}
        highlightedCode={highlightedCode}
        language={lang}
        title={title}
      />
    </CodeCollapsibleWrapper>
  );
};
