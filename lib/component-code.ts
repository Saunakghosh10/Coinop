import { formatCode } from "@/lib/format-code";
import { getDemoSource, getRegistrySource } from "@/lib/registry";

/** Lines sent with the page. The collapsed code box shows about 13. */
export const CODE_HEAD_LINES = 30;

export const getComponentCode = async (name: string) => {
  const code = (await getDemoSource(name)) ?? (await getRegistrySource(name));
  return code ? await formatCode(code) : null;
};

export const getFullCodeUrl = (name: string) => `/api/code/${name}`;
