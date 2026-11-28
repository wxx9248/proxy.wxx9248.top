import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export const root = resolve(import.meta.dirname, "../../..");
const distDir = join(root, "dist");

export type Route = { pattern: string; zone_name?: string };
export type Config = {
  assets?: Record<string, unknown>;
  name?: string;
  routes?: Route[];
  [key: string]: unknown;
};

// Drops // and /* */ comments, leaving string contents (such as URLs) alone.
const stripComments = (text: string): string => {
  let out = "";
  let inString = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index);
    const next = text.charAt(index + 1);
    if (inString) {
      out += char;
      if (char === "\\") {
        out += next;
        index += 1;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
      out += char;
    } else if (char === "/" && next === "/") {
      while (index < text.length && text.charAt(index) !== "\n") {
        index += 1;
      }
      out += "\n";
    } else if (char === "/" && next === "*") {
      index = text.indexOf("*/", index + 2) + 1;
      if (index === 0) {
        throw new Error("Unterminated comment in wrangler.jsonc");
      }
    } else {
      out += char;
    }
  }
  return out;
};

export const readWranglerConfig = (): Config =>
  JSON.parse(
    stripComments(readFileSync(join(root, "wrangler.jsonc"), "utf8"))
  ) as Config;

export const builtFiles = (): string[] => {
  if (!existsSync(distDir)) {
    throw new Error("dist/ is missing: run `pnpm build` first");
  }
  return readdirSync(distDir, { encoding: "utf8", recursive: true }).filter(
    (entry) => statSync(join(distDir, entry)).isFile()
  );
};

export const readDistHtml = (): string =>
  readFileSync(join(distDir, "index.html"), "utf8");
