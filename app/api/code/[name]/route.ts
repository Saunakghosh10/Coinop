import { getComponentCode } from "@/lib/component-code";
import { highlightCode } from "@/lib/highlight-code";
import registry from "@/registry.json";

// Full highlighted source for a component page's code box. Built once at build time
// and fetched only when someone expands the code, so the page itself stays light.
export const dynamicParams = false;

export const generateStaticParams = () =>
  registry.items.map((item) => ({ name: item.name }));

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ name: string }> }
) => {
  const { name } = await params;
  const code = await getComponentCode(name);
  if (!code) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(await highlightCode(code, "tsx"), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
};
