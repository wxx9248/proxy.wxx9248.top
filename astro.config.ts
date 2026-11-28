import { defineConfig } from "astro/config";

/*
 * Only "/" reaches the Worker (see wrangler.jsonc), so the page must not load
 * anything from the host. Astro inlines a page's script chunk when it has no
 * imports and is under assetsInlineLimit; with one script entry, Vite bundles
 * every module it imports into that chunk. With stylesheets inlined too, the
 * build is dist/index.html and nothing else (tests/unit/page.test.ts).
 */
export default defineConfig({
  build: { inlineStylesheets: "always" },
  compressHTML: true,
  site: "https://proxy.wxx9248.top",
  vite: {
    build: { assetsInlineLimit: () => true },
    css: { transformer: "lightningcss" }
  }
});
